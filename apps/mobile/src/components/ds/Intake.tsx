import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { useI18n } from '../../hooks/useI18n';
import { Text } from './Text';
import { TextInput } from './TextInput';
import { ChipChoice } from './ChipChoice';
import type { CatalogQuestion, JobAnswer } from '../../services/api';
import { words, type DraftAnswers } from '../../utils/intake';

/** The questions staff set for a service, asked after the problem is chosen. */
export function IntakeQuestions({ questions, answers, onChange }: { questions: CatalogQuestion[]; answers: DraftAnswers; onChange: (a: DraftAnswers) => void }) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const put = (key: string, value: DraftAnswers[string]) => onChange({ ...answers, [key]: value });
  return (
    <>
      {questions.map((q) => {
        const label = `${words(q.label, locale)}${q.required ? '' : ` (${t('intake.optional')})`}`;
        const v = answers[q.key];
        if (q.type === 'TEXT' || q.type === 'NUMBER') {
          return (
            <View key={q.key} style={{ marginTop: 20 }}>
              <TextInput label={label} value={typeof v === 'string' ? v : ''} onChangeText={(x) => put(q.key, x)} keyboardType={q.type === 'NUMBER' ? 'decimal-pad' : 'default'} maxLength={q.type === 'NUMBER' ? 10 : 300} />
            </View>
          );
        }
        const options = q.type === 'YESNO'
          ? [{ id: 'yes', label: t('intake.yes') }, { id: 'no', label: t('intake.no') }]
          : (q.options ?? []).map((o) => ({ id: o.value, label: words(o.label, locale) }));
        const selected = q.type === 'YESNO' ? (typeof v === 'boolean' ? [v ? 'yes' : 'no'] : []) : Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : [];
        return (
          <View key={q.key} style={{ marginTop: 20 }}>
            <Text variant="bodySmall" weight="medium" color={theme.colors.textSecondary} style={{ marginBottom: 8 }}>{label}</Text>
            <ChipChoice multiSelect={q.type === 'MULTI'} options={options} selectedIds={selected}
              onChange={(ids) => put(q.key, q.type === 'MULTI' ? ids : q.type === 'YESNO' ? ids[0] === 'yes' : ids[0] ?? '')} />
          </View>
        );
      })}
    </>
  );
}

/** What the customer answered, in the reader's language where staff wrote it. */
export function Answers({ answers }: { answers: JobAnswer[] | null | undefined }) {
  const theme = useTheme();
  const { locale } = useI18n();
  if (!answers?.length) return null;
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      {answers.map((a) => (
        <View key={a.key}>
          <Text variant="bodySmall" color={theme.colors.textSecondary}>{words(a.label, locale)}</Text>
          <Text variant="body" weight="semibold" color={theme.colors.textPrimary}>{typeof a.answer === 'string' ? a.answer : words(a.answer, locale)}</Text>
        </View>
      ))}
    </View>
  );
}
