import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, type Paged } from './api';

/** Load -> {data, loading, error, errorStatus, reload}. Pages render a real error with a retry, never invented rows. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [errorStatus, setErrorStatus] = useState<number | undefined>();

  /** Only the newest request may answer: a slow one for an old filter must not replace it. */
  const latest = useRef(0);
  /** Always loads with the current filters, even when called by something that started before they changed. */
  const current = useRef(load);
  current.current = load;

  const reload = useCallback(async () => {
    const mine = ++latest.current;
    setLoading(true);
    setError(undefined);
    setErrorStatus(undefined);
    try {
      const next = await current.current();
      if (mine === latest.current) setData(next);
    } catch (e) {
      if (mine === latest.current) {
        setError(e instanceof ApiError ? e.message : 'Could not reach the server.');
        setErrorStatus(e instanceof ApiError ? e.status : undefined);
      }
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void reload(); }, deps);
  return { data, loading, error, errorStatus, reload };
}

/** A cursor-paged list: the first page loads like useLoad; "more" appends the next one. */
export function usePaged<T>(page: (cursor?: string) => Promise<Paged<T>>, deps: unknown[] = []) {
  const [extra, setExtra] = useState<{ from: Paged<T>; items: T[]; cursor: string | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | undefined>();
  const first = useLoad(() => page(undefined), deps);
  // Later pages belong to the first page they continued; a reload starts again.
  const kept = extra && extra.from === first.data ? extra : null;
  const items = first.data ? [...first.data.items, ...(kept?.items ?? [])] : [];
  const cursor = kept ? kept.cursor : first.data?.nextCursor ?? null;
  const more = async () => {
    if (!cursor || !first.data || loadingMore) return;
    setLoadingMore(true); setMoreError(undefined);
    try {
      const next = await page(cursor);
      setExtra({ from: first.data, items: [...(kept?.items ?? []), ...next.items], cursor: next.nextCursor });
    } catch (e) { setMoreError(e instanceof ApiError ? e.message : 'Could not reach the server.'); } finally { setLoadingMore(false); }
  };
  return { ...first, items, hasMore: !!cursor, more, loadingMore, moreError };
}
