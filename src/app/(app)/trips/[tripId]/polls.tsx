import { Link, useLocalSearchParams } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { usePolls } from '@/hooks/use-trip-collections';
import { useTrip } from '@/hooks/use-trips';
import { closePoll, deletePoll, voteOnPoll } from '@/services/polls';
import type { Poll } from '@/types/models';

function PollCard({
  tripId,
  poll,
  uid,
  isHost,
}: {
  tripId: string;
  poll: Poll;
  uid: string;
  isHost: boolean;
}) {
  const theme = useTheme();
  const myVote = poll.votes[uid];
  const totalVotes = Object.keys(poll.votes).length;
  const open = poll.status === 'open';
  const canManage = isHost || poll.createdBy === uid;

  const tally = (optionId: string) =>
    Object.values(poll.votes).filter((v) => v === optionId).length;

  const confirmDelete = () =>
    Alert.alert('Delete this poll?', poll.question, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deletePoll(tripId, poll.id) },
    ]);

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.cardHeader}>
        <ThemedText type="smallBold" style={styles.question}>
          {poll.question}
        </ThemedText>
        {!open ? (
          <ThemedText type="small" themeColor="textSecondary">
            Closed
          </ThemedText>
        ) : null}
      </View>

      {poll.options.map((option) => {
        const count = tally(option.id);
        const isMine = myVote === option.id;
        const share = totalVotes > 0 ? count / totalVotes : 0;
        return (
          <Pressable
            key={option.id}
            disabled={!open}
            onPress={() => voteOnPoll(tripId, poll.id, uid, isMine ? null : option.id)}
            style={[
              styles.option,
              {
                backgroundColor: theme.background,
                borderColor: isMine ? theme.tint : theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.optionFill,
                { backgroundColor: theme.backgroundSelected, width: `${share * 100}%` },
              ]}
            />
            <View style={styles.optionContent}>
              <ThemedText type="small" style={isMine ? { color: theme.tint, fontWeight: '700' } : undefined}>
                {option.label}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {count}
              </ThemedText>
            </View>
          </Pressable>
        );
      })}

      <View style={styles.cardActions}>
        <ThemedText type="small" themeColor="textSecondary">
          {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
        </ThemedText>
        <View style={styles.spacer} />
        {canManage && open ? (
          <Pressable onPress={() => closePoll(tripId, poll.id)}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              Close poll
            </ThemedText>
          </Pressable>
        ) : null}
        {canManage ? (
          <Pressable onPress={confirmDelete}>
            <ThemedText type="small" style={{ color: theme.danger }}>
              Delete
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function PollsScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { user } = useAuth();
  const { trip } = useTrip(tripId);
  const { polls, loading, error } = usePolls(tripId);
  const theme = useTheme();

  if (loading || !user) return <LoadingState />;
  if (error) return <ErrorState message={error.message} />;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <FlatList
        data={polls}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <PollCard tripId={tripId} poll={item} uid={user.uid} isHost={trip?.hostUid === user.uid} />
        )}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            title="No polls yet"
            hint="Ask the group anything — where to eat, which day to fly, what to skip."
          />
        }
      />
      <View style={styles.footer}>
        <Link href={`/trips/${tripId}/poll-new`} asChild>
          <Button title="New poll" />
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.two, flexGrow: 1 },
  card: { borderRadius: 12, padding: Spacing.three, gap: Spacing.two },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  question: { flexShrink: 1 },
  option: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  optionFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  optionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
  },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  spacer: { flex: 1 },
  footer: { padding: Spacing.three },
});
