import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useMembers, useTrip } from '@/hooks/use-trips';
import { formatCents } from '@/lib/balances';
import { formatDateTime } from '@/lib/dates';
import { db } from '@/services/firebase';
import { deleteExpense, setExpenseReceipt } from '@/services/expenses';
import { deleteReceipt, getReceiptUrl, pickReceiptImage, uploadReceipt } from '@/services/receipts';
import type { Expense } from '@/types/models';

export default function ExpenseDetailScreen() {
  const { tripId, expenseId } = useLocalSearchParams<{ tripId: string; expenseId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { trip } = useTrip(tripId);
  const { members } = useMembers(tripId);
  const [expense, setExpense] = useState<Expense | null | 'loading'>('loading');
  const [receipt, setReceipt] = useState<{ path: string; url: string } | null>(null);
  const [attaching, setAttaching] = useState(false);

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'trips', tripId, 'expenses', expenseId), (snapshot) => {
      setExpense(
        snapshot.exists()
          ? ({ id: snapshot.id, ...snapshot.data({ serverTimestamps: 'estimate' }) } as Expense)
          : null
      );
    });
    return unsubscribe;
  }, [tripId, expenseId]);

  const receiptPath = expense !== 'loading' ? (expense?.receiptPath ?? null) : null;
  useEffect(() => {
    if (receiptPath) {
      getReceiptUrl(receiptPath)
        .then((url) => setReceipt({ path: receiptPath, url }))
        .catch(() => {});
    }
  }, [receiptPath]);
  // Derived, so a stale URL never shows for a different/removed receipt.
  const receiptUrl = receiptPath && receipt?.path === receiptPath ? receipt.url : null;

  if (expense === 'loading' || !user || !members) return <LoadingState />;
  if (!expense) {
    router.back();
    return null;
  }

  const nameOf = (uid: string) =>
    uid === user.uid ? 'You' : (members.find((m) => m.uid === uid)?.displayName ?? 'Someone');
  const canEdit = expense.createdBy === user.uid || trip?.hostUid === user.uid;

  const attach = async (source: 'camera' | 'library') => {
    try {
      const uri = await pickReceiptImage(source);
      if (!uri) return;
      setAttaching(true);
      const path = await uploadReceipt(tripId, expenseId, uri);
      await setExpenseReceipt(tripId, expenseId, path);
    } catch {
      Alert.alert('Upload failed', 'Check your connection and try again.');
    } finally {
      setAttaching(false);
    }
  };

  const confirmDelete = () =>
    Alert.alert('Delete this expense?', expense.description, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (expense.receiptPath) await deleteReceipt(expense.receiptPath).catch(() => {});
          await deleteExpense(tripId, expenseId);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <ThemedText type="subtitle">{expense.description}</ThemedText>
      <ThemedText type="title">{formatCents(expense.amountCents)}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {nameOf(expense.paidBy)} paid · {expense.createdAt ? formatDateTime(expense.createdAt) : ''}
      </ThemedText>

      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
        Split {expense.splitType === 'equal' ? 'equally' : 'by exact amounts'}
      </ThemedText>
      <View style={styles.splits}>
        {Object.entries(expense.splits).map(([uid, cents]) => (
          <View key={uid} style={styles.splitRow}>
            <ThemedText type="small">{nameOf(uid)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatCents(cents)}
            </ThemedText>
          </View>
        ))}
      </View>

      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
        Receipt
      </ThemedText>
      {receiptUrl ? (
        <Image source={{ uri: receiptUrl }} style={styles.receipt} contentFit="contain" />
      ) : expense.receiptPath ? (
        <LoadingState label="Loading receipt…" />
      ) : canEdit ? (
        <View style={styles.receiptButtons}>
          <Button
            title="Take photo"
            variant="secondary"
            loading={attaching}
            onPress={() => attach('camera')}
          />
          <Button
            title="Choose photo"
            variant="secondary"
            loading={attaching}
            onPress={() => attach('library')}
          />
        </View>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          No receipt attached
        </ThemedText>
      )}

      {canEdit ? <Button title="Delete expense" variant="danger" onPress={confirmDelete} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { marginTop: Spacing.two },
  splits: { gap: Spacing.one },
  splitRow: { flexDirection: 'row', justifyContent: 'space-between' },
  receipt: { width: '100%', height: 380, borderRadius: 12 },
  receiptButtons: { flexDirection: 'row', gap: Spacing.two },
});
