import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../src/hooks/useTheme';
import { useI18n } from '../../../src/hooks/useI18n';
import { useApi } from '../../../src/hooks/useApi';
import { useLiveReload } from '../../../src/hooks/useRealtime';
import { Screen } from '../../../src/components/ds/Screen';
import { Text } from '../../../src/components/ds/Text';
import { Button } from '../../../src/components/ds/Button';
import { SegmentedTabs } from '../../../src/components/ds/SegmentedTabs';
import { LinearGradient } from 'expo-linear-gradient';
import { AnimatedNumber } from '../../../src/components/motion/AnimatedNumber';
import { SettleUpForm } from '../../../src/components/ds/SettleUpForm';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ds/EmptyState';
import { formatMoney } from '../../../src/utils/money';
import * as api from '../../../src/services/api';
import { t, tn } from '../../../src/i18n';

function entryLabel(type: api.LedgerItem['type']) {
  switch (type) {
    case 'COMMISSION_OWED': return t('ledger.commission');
    case 'COMMISSION_SETTLED': return t('ledger.settled');
    case 'ADJUSTMENT': return t('ledger.adjustment');
    case 'ESCROW_CREDIT': return t('ledger.escrowCredit');
    case 'TAX': return t('ledger.tax');
    case 'PAYOUT': return t('ledger.payout');
    case 'PAYOUT_REVERSAL': return t('ledger.payoutReversal');
    case 'REFUND': return t('ledger.refund');
    case 'CHARGEBACK': return t('ledger.chargeback');
    default: return t('workerEarnings.entry');
  }
}

/** Real numbers only: what customers paid you, Fixli's fee, and what you still owe Fixli. */
export default function WorkerEarningsScreen() {
  const theme = useTheme();
  const { locale } = useI18n();
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const summary = useApi(() => api.getWorkerEarnings(period), [period]);
  const ledger = useApi(() => api.getLedger(), []);
  const [more, setMore] = useState<api.LedgerItem[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [settling, setSettling] = useState(false);

  const reloadAll = useCallback(() => { summary.reload(); ledger.reload(); setMore([]); setCursor(undefined); }, [summary.reload, ledger.reload]);
  useFocusEffect(useCallback(() => { reloadAll(); }, [reloadAll]));
  // Payments confirmed, settlements checked: refresh without pulling.
  useLiveReload(reloadAll, ['notification.created'], (e) => /^(payment|payout|settlement|balance)\./.test(String(e.data?.type)));

  const s = summary.data;
  if (summary.loading && !s) return <Screen title={t('worker.earnings')}><LoadingState /></Screen>;
  if (summary.error && !s) return <Screen title={t('worker.earnings')}><ErrorState message={summary.error} onRetry={summary.reload} /></Screen>;
  if (!s) return null;

  const m = (v: number) => formatMoney(v, s.currency, locale);
  const items = [...(ledger.data?.items ?? []), ...more];
  const next = cursor === undefined ? ledger.data?.nextCursor : cursor;
  const loadMore = async () => {
    if (!next) return;
    const page = await api.getLedger(next);
    setMore((x) => [...x, ...page.items]);
    setCursor(page.nextCursor);
  };

  return (
    <Screen title={t('worker.earnings')} onRefresh={reloadAll} refreshing={summary.loading && !!s}>
      <SegmentedTabs tabs={[{ id: 'week', label: t('workerEarnings.thisWeek') }, { id: 'month', label: t('workerEarnings.thisMonth') }]} value={period} onChange={setPeriod} />

      <LinearGradient colors={theme.gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: theme.borderRadius['2xl'], padding: 20 }}>
        <Text variant="bodySmall" color={theme.colors.onPrimary}>{t('workerEarnings.customersPaidYou')}</Text>
        <AnimatedNumber variant="display" value={s.gross} format={m} color={theme.colors.onPrimary} style={{ marginTop: 4 }} />
        <Text variant="bodySmall" color={theme.colors.onPrimary} style={{ marginTop: 8, opacity: 0.9 }}>
          {tn('common.jobs', s.jobs)} · {t('workerEarnings.feeAndNet', { fee: m(s.commission), net: m(s.net) })}
        </Text>
        {s.tax ? <Text variant="caption" color={theme.colors.onPrimary} style={{ marginTop: 4, opacity: 0.85 }}>{t('workerEarnings.taxLine', { label: s.taxRule?.label ?? '', amount: m(s.tax) })}</Text> : null}
        <Text variant="caption" color={theme.colors.onPrimary} style={{ marginTop: 6, opacity: 0.85 }}>{t('workerEarnings.today', { amount: m(s.today.gross) })}</Text>
      </LinearGradient>

      <View style={{ backgroundColor: s.limits.blocked ? theme.colors.error + '18' : theme.colors.surface, borderColor: s.limits.blocked ? theme.colors.error : s.limits.overSoft ? theme.colors.warning : theme.colors.border, borderWidth: 1.5, borderRadius: theme.borderRadius.xl, padding: 16, marginTop: 16 }}>
        {/* Card payments Fixli holds can leave the balance in the professional's favour. */}
        <Text variant="bodySmall" weight="semibold" color={theme.colors.textSecondary}>{s.owed < 0 ? t('workerEarnings.fixliOwesYou') : t('workerEarnings.youOweFixli')}</Text>
        <Text variant="h2" weight="bold" tabular color={s.owed < 0 ? theme.colors.successText : theme.colors.textPrimary} style={{ marginTop: 4 }}>{m(Math.abs(s.owed))}</Text>
        {s.owed < 0 ? <Text variant="bodySmall" color={theme.colors.textSecondary} style={{ marginTop: 4 }}>{t('workerEarnings.payoutNote')}</Text> : null}
        <Text variant="bodySmall" color={theme.colors.textSecondary} style={{ marginTop: 4 }}>
          {t('workerEarnings.feeRule', { percent: (s.commissionRule.rateBps / 100).toFixed(0), min: m(s.commissionRule.minMinor), max: m(s.commissionRule.maxMinor) })}
        </Text>
        {s.limits.blocked ? (
          <Text variant="body" weight="semibold" color={theme.colors.errorText} style={{ marginTop: 8 }} accessibilityRole="alert">
            {t('workerEarnings.newRequestsArePaused')}
          </Text>
        ) : s.limits.overSoft ? (
          <Text variant="body" color={theme.colors.warningText} style={{ marginTop: 8 }}>
            {t('workerEarnings.paySoon', { amount: m(s.limits.hardMinor), days: s.limits.maxDaysOwed })}
          </Text>
        ) : null}
        {s.pendingSettlement ? (
          <Text variant="bodySmall" color={theme.colors.textSecondary} style={{ marginTop: 8 }}>
            {t('workerEarnings.checkingPayment', { amount: m(s.pendingSettlement.amount) })}
          </Text>
        ) : s.owed > 0 && !settling ? (
          <View style={{ marginTop: 12 }}><Button title={t('workerEarnings.ivePaidFixli')} variant="secondary" onPress={() => setSettling(true)} /></View>
        ) : null}
        {settling && !s.pendingSettlement ? (
          <SettleUpForm owed={s.owed} currency={s.currency} rails={s.settlementRails} locale={locale} onDone={() => { setSettling(false); reloadAll(); }} />
        ) : null}
      </View>

      <Text variant="h3" weight="bold" color={theme.colors.textPrimary} style={{ marginTop: 28, marginBottom: 8 }}>{t('workerEarnings.feesAndPayments')}</Text>
      {!items.length && !ledger.loading ? (
        <EmptyState icon="receipt-outline" title={t('sharedNotifications.nothingYet')} message={t('workerEarnings.fixlisFeeAppearsHere')} />
      ) : null}
      {items.map((it) => (
        <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border }}>
          <Ionicons name={it.type === 'COMMISSION_SETTLED' ? 'checkmark-circle-outline' : it.type === 'ADJUSTMENT' ? 'swap-horizontal-outline' : 'receipt-outline'} size={22} color={theme.colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text variant="body" weight="semibold" color={theme.colors.textPrimary}>{entryLabel(it.type)}{it.jobTitle ? ` · ${it.jobTitle}` : !it.jobRequestId && it.type !== 'ADJUSTMENT' && it.note ? ` · ${it.note}` : ''}</Text>
            <Text variant="caption" color={theme.colors.textTertiary}>{new Date(it.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}{it.note && it.type === 'ADJUSTMENT' ? ` · ${it.note}` : ''}</Text>
          </View>
          <Text variant="body" weight="bold" color={it.amount > 0 ? theme.colors.textPrimary : theme.colors.successText}>
            {it.amount > 0 ? '+' : '−'}{formatMoney(Math.abs(it.amount), it.currency, locale)}
          </Text>
        </View>
      ))}
      {next ? <View style={{ marginTop: 12 }}><Button title={t('workerEarnings.showOlder')} variant="ghost" onPress={loadMore} /></View> : null}
    </Screen>
  );
}
