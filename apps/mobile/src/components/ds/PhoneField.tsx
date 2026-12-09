import React, { useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, TextInput as RNTextInput, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { examplePhone, type CountryConfig } from '@fixli/shared';
import { useTheme } from '../../hooks/useTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { Text } from './Text';
import { t } from '../../i18n';

export interface PhoneFieldProps {
  label: string;
  country: CountryConfig;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  onCountryPress: () => void;
  error?: string;
  autoFocus?: boolean;
  /** Only show the country chip as tappable when there is more than one country to choose. */
  canChangeCountry: boolean;
}

/** Country chip + number input — same box size as TextInput / PasswordField. */
export const PhoneField = ({
  label, country, value, onChangeText, onBlur, onCountryPress, error, autoFocus, canChangeCountry,
}: PhoneFieldProps) => {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const [isFocused, setIsFocused] = useState(false);
  const focusAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(focusAnim, {
      toValue: isFocused ? 1 : 0,
      duration: reduceMotion ? 0 : theme.motion.duration.fast,
      useNativeDriver: false,
    }).start();
  }, [isFocused, reduceMotion, focusAnim, theme.motion.duration.fast]);

  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [error ? theme.colors.error : theme.colors.border, error ? theme.colors.error : theme.colors.primary],
  });

  const backgroundColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.colors.surfaceElevated, theme.colors.background],
  });

  return (
    <View style={styles.container}>
      <Text variant="bodySmall" weight="medium" color={theme.colors.textSecondary} style={{ marginBottom: theme.spacing.xs }}>
        {label}
      </Text>
      <Animated.View
        style={[
          styles.row,
          {
            borderColor,
            backgroundColor,
            borderRadius: theme.borderRadius.lg,
            borderWidth: theme.control.borderWidth,
            minHeight: theme.control.height,
          },
        ]}
      >
        <TouchableOpacity
          onPress={onCountryPress}
          disabled={!canChangeCountry}
          accessibilityRole="button"
          accessibilityLabel={`${country.name}, +${country.dialCode}`}
          accessibilityHint={canChangeCountry ? t('phoneField.doubleTapToChange') : undefined}
          style={[styles.chip, { borderEndColor: theme.colors.border, paddingHorizontal: theme.control.paddingHorizontal }]}
          hitSlop={{ top: 8, bottom: 8 }}
        >
          <Text variant="bodyLarge">{country.flag}</Text>
          <Text variant="bodyLarge" weight="semibold" color={theme.colors.textPrimary} style={{ marginStart: 6 }}>
            +{country.dialCode}
          </Text>
          {canChangeCountry && <Ionicons name="chevron-down" size={16} color={theme.colors.textTertiary} style={{ marginStart: 4 }} />}
        </TouchableOpacity>
        <RNTextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            onBlur?.();
          }}
          autoFocus={autoFocus}
          placeholder={examplePhone(country.code)}
          placeholderTextColor={theme.colors.textTertiary}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          autoCorrect={false}
          maxLength={22}
          accessibilityLabel={label}
          testID="phone-input"
          style={[
            styles.input,
            {
              color: theme.colors.textPrimary,
              fontSize: theme.control.fontSize,
              paddingHorizontal: theme.control.paddingHorizontal,
              lineHeight: theme.control.fontSize + 4,
              minHeight: theme.control.height - theme.control.borderWidth * 2,
            },
          ]}
        />
      </Animated.View>
      {error ? (
        <Text variant="caption" color={theme.colors.errorText} accessibilityRole="alert" style={{ marginTop: theme.spacing.xs }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', borderEndWidth: 1 },
  input: { flex: 1, paddingVertical: 0, margin: 0, writingDirection: 'ltr', textAlign: 'left' },
});
