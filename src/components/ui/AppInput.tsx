import type { ComponentPropsWithRef } from 'react';
import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';

import { useTheme } from '@/src/theme/ThemeProvider';

import { AppText } from './AppText';

export interface AppInputProps
  extends Omit<ComponentPropsWithRef<typeof TextInput>, 'style'> {
  label?: string;
  helperText?: string;
  error?: string;
  leftAccessory?: React.ReactNode;
  rightAccessory?: React.ReactNode;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  inputContainerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export function AppInput({
  label,
  helperText,
  error,
  leftAccessory,
  rightAccessory,
  disabled = false,
  editable,
  containerStyle,
  inputContainerStyle,
  inputStyle,
  onFocus,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  multiline,
  ...rest
}: AppInputProps) {
  const { theme } = useTheme();
  const { colors, radii, spacing, typography } = theme;
  const [isFocused, setIsFocused] = useState(false);

  const isDisabled = Boolean(disabled || editable === false);
  const borderColor = error
    ? colors.danger
    : isFocused
      ? colors.primary
      : colors.border;

  return (
    <View style={[styles.wrapper, { gap: spacing.xxs }, containerStyle]}>
      {label ? (
        <AppText variant="label" color={error ? 'danger' : 'text'}>
          {label}
        </AppText>
      ) : null}

      <View
        style={[
          styles.inputContainer,
          {
            minHeight: multiline ? 96 : 48,
            borderRadius: radii.md,
            borderColor,
            backgroundColor: isDisabled ? colors.elevatedSurface : colors.surface,
            paddingHorizontal: spacing.md,
            paddingVertical: multiline ? spacing.sm : 0,
            gap: spacing.xs,
          },
          isDisabled && styles.disabled,
          inputContainerStyle,
        ]}
      >
        {leftAccessory}
        <TextInput
          editable={!isDisabled}
          multiline={multiline}
          placeholderTextColor={colors.mutedText}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          keyboardAppearance={theme.isDark ? 'dark' : 'light'}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={accessibilityHint ?? (!error ? helperText : undefined)}
          accessibilityState={{
            disabled: isDisabled,
            ...accessibilityState,
          }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            typography.body,
            {
              color: colors.text,
              textAlignVertical: multiline ? 'top' : 'center',
            },
            inputStyle,
          ]}
          {...rest}
        />
        {rightAccessory}
      </View>

      {error ? (
        <AppText
          variant="caption"
          color="danger"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="caption" color="mutedText">
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  input: {
    flex: 1,
    paddingVertical: 0,
  },
  disabled: {
    opacity: 0.6,
  },
});
