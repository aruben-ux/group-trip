import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useMembers } from '@/hooks/use-trips';
import { formatCents, splitEqually, splitsAreValid } from '@/lib/balances';
import { addExpense, setExpenseReceipt } from '@/services/expenses';
import { pickReceiptImage, uploadReceipt } from '@/services/receipts';

/** "12.50", "12", ".5" -> cents; null when unparseable */
function parseDollarsToCents(input: string): number | null {
  const match = input.trim().match(/^\$?(\d*)(?:\.(\d{1,2}))?$/);
  if (!match || (!match[1] && !match[2])) return null;
  const dollars = Number(match[1] || 0);
  const cents = Number((match[2] ?? '').padEnd(2, '0') || 0);
  return dollars * 100 + cents;
}

export default function ExpenseNewScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const { activeMembers } = useMembers(tripId);

  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [paidBy, setPaidBy] = useState<string | null>(null);
  const [splitType, setSplitType] = useState<'equal' | 'exact'>('equal');
  const [participants, setParticipants] = useState<Set<string> | null>(null);
  const [exactTexts, setExactTexts] = useState<Record<string, string>>({});
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const amountCents = parseDollarsToCents(amountText);

  // Default: everyone participates, current user paid.
  const allUids = useMemo(() => (activeMembers ?? []).map((m) => m.uid), [activeMembers]);
  const included = participants ?? new Set(allUids);
  const payer = paidBy ?? user?.uid ?? null;

  const exactCents: Record<string, number> = {};
  let exactTotal = 0;
  for (const uid of included) {
    const cents = parseDollarsToCents(exactTexts[uid] ?? '') ?? 0;
    exactCents[uid] = cents;
    exactTotal += cents;
  }

  const splits =
    amountCents != null && included.size > 0
      ? splitType === 'equal'
        ? splitEqually(amountCents, [...included])
        : exactCents
      : null;

  if (!activeMembers || !user) return <LoadingState />;

  const toggleParticipant = (uid: string) => {
    const next = new Set(included);
    if (next.has(uid)) next.delete(uid);
    else next.add(uid);
    setParticipants(next);
  };

  const attachReceipt = async (source: 'camera' | 'library') => {
    try {
      const uri = await pickReceiptImage(source);
      if (uri) setReceiptUri(uri);
    } catch {
      Alert.alert('Could not open the camera', 'Check the app permission in Settings.');
    }
  };

  const submit = async () => {
    setError(null);
    if (!description.trim()) return setError('What was this for?');
    if (amountCents == null || amountCents <= 0) return setError('Enter a valid amount');
    if (!payer) return setError('Who paid?');
    if (included.size === 0) return setError('Pick at least one person to split with');
    if (!splits || !splitsAreValid(amountCents, splits)) {
      return setError(
        splitType === 'exact'
          ? `Exact amounts must add up to ${formatCents(amountCents)} (currently ${formatCents(exactTotal)})`
          : 'Split doesn’t add up — check the amounts'
      );
    }

    setSubmitting(true);
    try {
      const expenseId = await addExpense(tripId, user.uid, {
        description: description.trim(),
        amountCents,
        paidBy: payer,
        splitType,
        splits,
      });
      // The expense exists even if the upload fails — retry from the detail screen.
      if (receiptUri) {
        try {
          const path = await uploadReceipt(tripId, expenseId, receiptUri);
          await setExpenseReceipt(tripId, expenseId, path);
        } catch {
          Alert.alert('Receipt upload failed', 'The expense was saved. Re-attach the photo from the expense screen.');
        }
      }
      router.back();
    } catch {
      setError('Could not save the expense. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <TextField
        label="Description"
        placeholder="Dinner at Ichiran"
        value={description}
        onChangeText={setDescription}
      />
      <TextField
        label="Amount (USD)"
        placeholder="84.50"
        keyboardType="decimal-pad"
        value={amountText}
        onChangeText={setAmountText}
      />

      <ThemedText type="smallBold" themeColor="textSecondary">
        Paid by
      </ThemedText>
      <View style={styles.chips}>
        {activeMembers.map((m) => (
          <Pressable
            key={m.uid}
            onPress={() => setPaidBy(m.uid)}
            style={[
              styles.chip,
              {
                backgroundColor: payer === m.uid ? theme.tint : theme.backgroundElement,
              },
            ]}
          >
            <ThemedText
              type="small"
              style={{ color: payer === m.uid ? theme.onTint : theme.text }}
            >
              {m.uid === user.uid ? 'You' : m.displayName}
            </ThemedText>
          </Pressable>
        ))}
      </View>

      <ThemedText type="smallBold" themeColor="textSecondary">
        Split
      </ThemedText>
      <View style={styles.chips}>
        {(['equal', 'exact'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setSplitType(t)}
            style={[
              styles.chip,
              { backgroundColor: splitType === t ? theme.tint : theme.backgroundElement },
            ]}
          >
            <ThemedText type="small" style={{ color: splitType === t ? theme.onTint : theme.text }}>
              {t === 'equal' ? 'Equally' : 'Exact amounts'}
            </ThemedText>
          </Pressable>
        ))}
      </View>

      <View style={styles.participants}>
        {activeMembers.map((m) => {
          const on = included.has(m.uid);
          return (
            <View key={m.uid} style={styles.participantRow}>
              <Pressable onPress={() => toggleParticipant(m.uid)} style={styles.participantName}>
                <Avatar name={m.displayName} photoURL={m.photoURL} size={28} />
                <ThemedText
                  type="small"
                  themeColor={on ? 'text' : 'textSecondary'}
                  style={!on ? styles.strikethrough : undefined}
                >
                  {m.uid === user.uid ? 'You' : m.displayName}
                </ThemedText>
              </Pressable>
              {on && splitType === 'exact' ? (
                <TextField
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  style={styles.exactInput}
                  value={exactTexts[m.uid] ?? ''}
                  onChangeText={(v) => setExactTexts((prev) => ({ ...prev, [m.uid]: v }))}
                />
              ) : on && splits ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {formatCents(splits[m.uid] ?? 0)}
                </ThemedText>
              ) : null}
            </View>
          );
        })}
      </View>

      <ThemedText type="smallBold" themeColor="textSecondary">
        Receipt (optional)
      </ThemedText>
      {receiptUri ? (
        <View style={styles.receiptPreviewRow}>
          <Image source={{ uri: receiptUri }} style={styles.receiptPreview} contentFit="cover" />
          <Button title="Remove" variant="ghost" onPress={() => setReceiptUri(null)} />
        </View>
      ) : (
        <View style={styles.chips}>
          <Button title="Take photo" variant="secondary" onPress={() => attachReceipt('camera')} />
          <Button title="Choose photo" variant="secondary" onPress={() => attachReceipt('library')} />
        </View>
      )}

      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
      <Button title="Save expense" loading={submitting} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  participants: { gap: Spacing.two },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    minHeight: 40,
  },
  participantName: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flex: 1 },
  strikethrough: { textDecorationLine: 'line-through' },
  exactInput: { minWidth: 100, minHeight: 40, paddingVertical: 6 },
  receiptPreviewRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  receiptPreview: { width: 96, height: 96, borderRadius: 8 },
});
