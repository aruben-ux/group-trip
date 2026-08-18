import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useMembers, useTrip } from '@/hooks/use-trips';
import { formatTripDates } from '@/lib/dates';
import { shareInvite } from '@/services/invites';
import { deleteTrip, leaveTrip, regenerateInviteCode } from '@/services/trips';

export default function TripSettingsScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { user, profile } = useAuth();
  const { trip } = useTrip(tripId);
  const { activeMembers } = useMembers(tripId);
  const [regenerating, setRegenerating] = useState(false);

  if (!trip || !activeMembers || !user) return <LoadingState />;

  const isHost = trip.hostUid === user.uid;

  const regenerate = () =>
    Alert.alert(
      'Regenerate invite code?',
      'The old code stops working immediately. Anyone you already invited but who hasn’t joined will need the new code.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          onPress: async () => {
            setRegenerating(true);
            try {
              await regenerateInviteCode(tripId, {
                uid: user.uid,
                displayName: profile?.displayName ?? 'Host',
              });
            } finally {
              setRegenerating(false);
            }
          },
        },
      ]
    );

  const kick = (uid: string, name: string) =>
    Alert.alert(`Remove ${name}?`, 'They lose access to this trip. Their expenses stay in history. Consider regenerating the invite code so they can’t rejoin.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => leaveTrip(tripId, uid) },
    ]);

  const leave = () =>
    Alert.alert('Leave this trip?', 'You’ll need a new invite to rejoin.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          await leaveTrip(tripId, user.uid);
          router.replace('/');
        },
      },
    ]);

  const confirmDeleteTrip = () =>
    Alert.alert('Delete this trip?', 'This deletes the trip for everyone. There is no undo.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete trip',
        style: 'destructive',
        onPress: async () => {
          await deleteTrip(tripId);
          router.replace('/');
        },
      },
    ]);

  return (
    <Screen>
      <ThemedText type="subtitle">{trip.name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {[trip.destination, formatTripDates(trip.startDate, trip.endDate)]
          .filter(Boolean)
          .join(' · ') || 'No destination or dates set'}
      </ThemedText>

      <View style={[styles.inviteCard, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary">
          Invite code
        </ThemedText>
        <ThemedText type="subtitle" style={styles.code}>
          {trip.activeInviteCode}
        </ThemedText>
        <Button title="Share invite" onPress={() => shareInvite(trip.name, trip.activeInviteCode)} />
        {isHost ? (
          <Button
            title="Regenerate code"
            variant="ghost"
            loading={regenerating}
            onPress={regenerate}
          />
        ) : null}
      </View>

      <ThemedText type="smallBold" themeColor="textSecondary">
        Members ({activeMembers.length})
      </ThemedText>
      <View style={styles.members}>
        {activeMembers.map((m) => (
          <View key={m.uid} style={styles.memberRow}>
            <Avatar name={m.displayName} photoURL={m.photoURL} size={36} />
            <View style={styles.memberBody}>
              <ThemedText type="small">
                {m.uid === user.uid ? `${m.displayName} (you)` : m.displayName}
              </ThemedText>
              {m.role === 'host' ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Host
                </ThemedText>
              ) : null}
            </View>
            {isHost && m.role !== 'host' ? (
              <Button
                title="Remove"
                variant="ghost"
                onPress={() => kick(m.uid, m.displayName)}
              />
            ) : null}
          </View>
        ))}
      </View>

      {!isHost ? <Button title="Leave trip" variant="danger" onPress={leave} /> : null}
      {isHost ? <Button title="Delete trip" variant="danger" onPress={confirmDeleteTrip} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  inviteCard: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
    alignItems: 'stretch',
  },
  code: { textAlign: 'center', letterSpacing: 4 },
  members: { gap: Spacing.two },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  memberBody: { flex: 1 },
});
