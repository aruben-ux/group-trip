import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useExpenses } from '@/hooks/use-trip-collections';
import { useMembers } from '@/hooks/use-trips';
import { formatCents } from '@/lib/balances';
import { formatDateTime } from '@/lib/dates';
import type { Expense } from '@/types/models';

export default function ExpensesScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { members } = useMembers(tripId);
  const { expenses, balances, loading, error } = useExpenses(tripId);
  const theme = useTheme();

  if (loading || !user || !members) return <LoadingState />;
  if (error) return <ErrorState message={error.message} />;

  const nameOf = (uid: string) =>
    members.find((m) => m.uid === uid)?.displayName ?? 'Someone';
  const myBalance = balances?.get(user.uid) ?? 0;

  const renderExpense = ({ item }: { item: Expense }) => (
    <Pressable
      onPress={() => router.push(`/trips/${tripId}/expense/${item.id}`)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
      ]}
    >
      <View style={styles.rowBody}>
        <ThemedText type="smallBold">{item.description}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {nameOf(item.paidBy)} paid · {item.createdAt ? formatDateTime(item.createdAt) : ''}
          {item.receiptPath ? ' · 🧾' : ''}
        </ThemedText>
      </View>
      <ThemedText type="smallBold">{formatCents(item.amountCents)}</ThemedText>
    </Pressable>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <FlatList
        data={expenses}
        keyExtractor={(e) => e.id}
        renderItem={renderExpense}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={[styles.balanceCard, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="small" themeColor="textSecondary">
              Your balance
            </ThemedText>
            <ThemedText
              type="subtitle"
              style={{ color: myBalance > 0 ? theme.success : myBalance < 0 ? theme.danger : theme.text }}
            >
              {myBalance > 0 ? '+' : ''}
              {formatCents(myBalance)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {myBalance > 0
                ? 'The group owes you'
                : myBalance < 0
                  ? 'You owe the group'
                  : 'All settled up'}
            </ThemedText>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            title="No expenses yet"
            hint="Add what you paid for and the app will keep score."
          />
        }
      />
      <View style={styles.footer}>
        <Link href={`/trips/${tripId}/expense-new`} asChild>
          <Button title="Add expense" />
        </Link>
        <Link href={`/trips/${tripId}/settle-up`} asChild>
          <Button title="Settle up" variant="secondary" />
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.two, flexGrow: 1 },
  balanceCard: {
    borderRadius: 12,
    padding: Spacing.three,
    alignItems: 'center',
    gap: Spacing.half,
    marginBottom: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: 12,
    padding: Spacing.three,
  },
  rowBody: { flex: 1, gap: Spacing.half },
  footer: { padding: Spacing.three, gap: Spacing.two },
});
