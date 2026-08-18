import { Ionicons } from '@expo/vector-icons';
import { Link, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, SectionList, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useItinerary } from '@/hooks/use-trip-collections';
import { useTrip } from '@/hooks/use-trips';
import { formatItineraryDay } from '@/lib/dates';
import {
  deleteItineraryItem,
  setItineraryStatus,
  voteOnItineraryItem,
} from '@/services/itinerary';
import type { ItineraryItem } from '@/types/models';

function ItemCard({
  tripId,
  item,
  uid,
  isHost,
}: {
  tripId: string;
  item: ItineraryItem;
  uid: string;
  isHost: boolean;
}) {
  const theme = useTheme();
  const myVote = item.votes[uid];
  const ups = Object.values(item.votes).filter((v) => v === 'up').length;
  const downs = Object.values(item.votes).filter((v) => v === 'down').length;
  const confirmed = item.status === 'confirmed';

  const vote = (v: 'up' | 'down') =>
    voteOnItineraryItem(tripId, item.id, uid, myVote === v ? null : v);

  const confirmDelete = () =>
    Alert.alert('Remove this plan?', item.title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteItineraryItem(tripId, item.id) },
    ]);

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitle}>
          {item.startTime ? (
            <ThemedText type="smallBold" themeColor="textSecondary">
              {item.startTime}
            </ThemedText>
          ) : null}
          <ThemedText type="smallBold">{item.title}</ThemedText>
        </View>
        <View
          style={[
            styles.badge,
            { backgroundColor: confirmed ? theme.success : theme.backgroundSelected },
          ]}
        >
          <ThemedText
            type="small"
            style={{ color: confirmed ? theme.onTint : theme.textSecondary, fontSize: 11 }}
          >
            {confirmed ? 'Confirmed' : 'Proposed'}
          </ThemedText>
        </View>
      </View>
      {item.location ? (
        <ThemedText type="small" themeColor="textSecondary">
          📍 {item.location}
        </ThemedText>
      ) : null}
      {item.notes ? <ThemedText type="small">{item.notes}</ThemedText> : null}

      <View style={styles.cardActions}>
        <Pressable onPress={() => vote('up')} style={styles.voteButton}>
          <Ionicons
            name={myVote === 'up' ? 'thumbs-up' : 'thumbs-up-outline'}
            size={18}
            color={myVote === 'up' ? theme.tint : theme.textSecondary}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {ups}
          </ThemedText>
        </Pressable>
        <Pressable onPress={() => vote('down')} style={styles.voteButton}>
          <Ionicons
            name={myVote === 'down' ? 'thumbs-down' : 'thumbs-down-outline'}
            size={18}
            color={myVote === 'down' ? theme.danger : theme.textSecondary}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {downs}
          </ThemedText>
        </Pressable>
        <View style={styles.spacer} />
        {isHost ? (
          <Pressable
            onPress={() => setItineraryStatus(tripId, item.id, confirmed ? 'proposed' : 'confirmed')}
          >
            <ThemedText type="small" style={{ color: theme.tint }}>
              {confirmed ? 'Unconfirm' : 'Confirm'}
            </ThemedText>
          </Pressable>
        ) : null}
        {isHost || item.createdBy === uid ? (
          <Pressable onPress={confirmDelete}>
            <Ionicons name="trash-outline" size={18} color={theme.textSecondary} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function ItineraryScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { user } = useAuth();
  const { trip } = useTrip(tripId);
  const { items, loading, error } = useItinerary(tripId);
  const theme = useTheme();

  if (loading || !user) return <LoadingState />;
  if (error) return <ErrorState message={error.message} />;

  const isHost = trip?.hostUid === user.uid;
  const byDay = new Map<string, ItineraryItem[]>();
  for (const item of items ?? []) {
    byDay.set(item.day, [...(byDay.get(item.day) ?? []), item]);
  }
  const sections = [...byDay.entries()].map(([day, data]) => ({ title: day, data }));

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ItemCard tripId={tripId} item={item} uid={user.uid} isHost={isHost} />
        )}
        renderSectionHeader={({ section }) => (
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionHeader}>
            {formatItineraryDay(section.title)}
          </ThemedText>
        )}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <EmptyState
            title="Nothing planned yet"
            hint="Propose an activity and let the group vote on it."
          />
        }
      />
      <View style={styles.footer}>
        <Link href={`/trips/${tripId}/itinerary-new`} asChild>
          <Button title="Propose a plan" />
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.two, flexGrow: 1 },
  sectionHeader: { paddingTop: Spacing.two },
  card: { borderRadius: 12, padding: Spacing.three, gap: Spacing.one },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  cardTitle: { flexDirection: 'row', gap: Spacing.two, flexShrink: 1, alignItems: 'center' },
  badge: { borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2, alignSelf: 'flex-start' },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingTop: Spacing.one,
  },
  voteButton: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  spacer: { flex: 1 },
  footer: { padding: Spacing.three },
});
