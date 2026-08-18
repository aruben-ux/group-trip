import { ScrollView, StyleSheet, View, type ViewProps } from 'react-native';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ScreenProps = ViewProps & {
  /** Wrap content in a ScrollView (default true) */
  scroll?: boolean;
};

/** Standard page container: themed background, padding, centered max width. */
export function Screen({ scroll = true, style, children, ...rest }: ScreenProps) {
  const theme = useTheme();
  const inner = (
    <View style={[styles.inner, style]} {...rest}>
      {children}
    </View>
  );
  if (!scroll) {
    return <View style={[styles.root, { backgroundColor: theme.background }]}>{inner}</View>;
  }
  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      {inner}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
});
