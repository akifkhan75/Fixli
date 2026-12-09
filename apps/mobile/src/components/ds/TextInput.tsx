import React, { useState, useRef, useEffect } from 'react';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import {
  TextInput as RNTextInput,
  TextInputProps as RNTextInputProps,
  View,
  StyleSheet,
  Animated,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { Text } from './Text';
import { t } from '../../i18n';

export interface TextInputProps extends RNTextInputProps {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  /** Spacing around the whole field (label and error included). */
  containerStyle?: StyleProp<ViewStyle>;
}

export const TextInput = ({
  label,
  error,
  leftIcon,
  rightIcon,
  onFocus,
  onBlur,
  style,
  value,
  containerStyle,
  ...props
}: TextInputProps) => {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const focusAnim = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    Animated.timing(focusAnim, {
      toValue: isFocused ? 1 : 0,
      duration: reduceMotion ? 0 : theme.motion.duration.fast,
      useNativeDriver: false,
    }).start();
  }, [isFocused, reduceMotion, focusAnim, theme.motion.duration.fast]);

  const handleFocus = (e: any) => {
    setIsFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (e: any) => {
    setIsFocused(false);
    onBlur?.(e);
  };

  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [error ? theme.colors.error : theme.colors.border, error ? theme.colors.error : theme.colors.primary],
  });

  const backgroundColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.colors.surfaceElevated, theme.colors.background],
  });

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text variant="bodySmall" weight="medium" style={{ color: theme.colors.textSecondary, marginBottom: theme.spacing.xs }}>
          {label}
        </Text>
      )}

      <Animated.View
        style={[
          styles.inputWrapper,
          {
            borderColor,
            backgroundColor,
            borderRadius: theme.borderRadius.lg,
            borderWidth: theme.control.borderWidth,
            minHeight: theme.control.height,
          },
        ]}
      >
        {leftIcon && <View style={[styles.iconLeft, { paddingLeft: theme.control.iconGap }]}>{leftIcon}</View>}

        <RNTextInput
          style={[
            styles.input,
            {
              color: theme.colors.textPrimary,
              fontSize: theme.control.fontSize,
              paddingHorizontal: theme.control.paddingHorizontal,
              lineHeight: theme.control.fontSize + 4,
            },
            style,
          ]}
          onFocus={handleFocus}
          onBlur={handleBlur}
          value={value}
          placeholderTextColor={theme.colors.textTertiary}
          accessible
          accessibilityLabel={props.accessibilityLabel || label || props.placeholder}
          accessibilityHint={error ? t('textInput.error', { error }) : props.accessibilityHint}
          {...props}
        />

        {rightIcon && <View style={[styles.iconRight, { paddingRight: theme.control.iconGap }]}>{rightIcon}</View>}
      </Animated.View>

      {error && (
        <Text variant="caption" style={{ color: theme.colors.errorText, marginTop: theme.spacing.xs }}>
          {error}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    paddingVertical: 0,
    margin: 0,
    alignSelf: 'stretch',
  },
  iconLeft: {},
  iconRight: {},
});
