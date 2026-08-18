import { useLocalSearchParams } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useExpenses } from '@/hooks/use-trip-collections';
import { useMembers, useTrip } from '@/hooks/use-trips';
import { formatCents, type Transaction } from '@/lib/balances';
import { payWithPayPal, payWithVenmo } from '@/services/deeplinks';
import { recordSettlement } from '@/services/expenses';
import { db } from '@/services/firebase';
import type { UserProfile } from '@/types/models';

function SettleRow({
  tripId,
  transaction,
  meUid,
  nameOf,
  tripName,
}: {
  tripId: string;
  transaction: Transaction;
  meUid: string;
  nameOf: (uid: string) => string;
  tripName: string;
}) {
  const theme = useTheme();
  const iOwe = transaction.fromUid === meUid;
  const owedToMe = transaction.toUid === meUid;
  const [recipient, setRecipient] = useState<UserProfile | null>(null);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    if (!iOwe) return;
    getDoc(doc(db, 'users', transaction.toUid)).then((snapshot) => {
      if (snapshot.exists()) setRecipient({ uid: snapshot.id, ...snapshot.data() } as UserProfile);
    });
  }, [iOwe, transaction.toUid]);

  const note = `${tripName} — settling up`;

  const markSettled = (method: 'venmo' | 'paypal' | 'cash' | 'other') => {
    Alert.alert(
      'Mark as settled?',
      `Record that ${nameOf(transaction.fromUid)} paid ${nameOf(transaction.toUid)} ${formatCents(transaction.amountCents)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark settled',
          onPress: async () => {
            setRecording(true);
            try {
              await recordSettlement(tripId, { ...transaction, method });
            } finally {
              setRecording(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="small">
        <ThemedText type="smallBold">{nameOf(transaction.fromUid)}</ThemedText>
        {' pays '}
        <ThemedText type="smallBold">{nameOf(transaction.toUid)}</ThemedText>
      </ThemedText>
      <ThemedText type="subtitle" style={styles.amount}>
        {formatCents(transaction.amountCents)}
      </ThemedText>

      {iOwe ? (
        <View style={styles.payButtons}>
          {recipient?.venmoHandle ? (
            <Button
              title="Pay with Venmo"
              onPress={() => payWithVenmo(recipient.venmoHandle!, transaction.amountCents, note)}
            />
          ) : null}
          {recipient?.paypalMeHandle ? (
            <Button
              title="Pay with PayPal"
              variant="secondary"
              onPress={() => payWithPayPal(recipient.paypalMeHandle!, transaction.amountCents)}
            />
          ) : null}
          {recipient && !recipient.venmoHandle && !recipient.paypalMeHandle ? (
            <ThemedText type="small" themeColor="textSecondary">
              Ask {nameOf(transaction.toUid)} to add a payment handle in their profile.
            </ThemedText>
          ) : null}
        </View>
      ) : null}

      {iOwe || owedToMe ? (
        <Button
          title="Mark as settled"
          variant="ghost"
          loading={recording}
          onPress={() => markSettled(iOwe ? 'venmo' : 'cash')}
        />
      ) : null}
    </View>
  );
}

export default function SettleUpScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { user } = useAuth();
  const { trip } = useTrip(tripId);
  const { members } = useMembers(tripId);
  const { suggestedSettlements, loading } = useExpenses(tripId);

  if (loading || !user || !members || !suggestedSettlements) return <LoadingState />;

  const nameOf = (uid: string) =>
    uid === user.uid ? 'You' : (members.find((m) => m.uid === uid)?.displayName ?? 'Someone');

  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        The fewest payments that settle everyone up. Pay outside the app, then mark it settled.
      </ThemedText>
      {suggestedSettlements.length === 0 ? (
        <EmptyState title="All settled up 🎉" hint="No one owes anyone anything." />
      ) : (
        suggestedSettlements.map((t, i) => (
          <SettleRow
            key={`${t.fromUid}-${t.toUid}-${i}`}
            tripId={tripId}
            transaction={t}
            meUid={user.uid}
            nameOf={nameOf}
            tripName={trip?.name ?? 'Group trip'}
          />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { borderRadius: 12, padding: Spacing.three, gap: Spacing.two },
  amount: { textAlign: 'center' },
  payButtons: { gap: Spacing.two },
});
