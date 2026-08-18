import { Link, useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useTrips } from '@/hooks/use-trips';
import { formatTripDates } from '@/lib/dates';
import type { Trip } from '@/types/models';

function TripCard({ trip }: { trip: Trip }) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(`/trips/${trip.id}/chat`)}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
      ]}
    >
      <Avatar name={trip.name} size={44} />
      <View style={styles.cardBody}>
        <ThemedText type="smallBold">{trip.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {[trip.destination, formatTripDates(trip.startDate, trip.endDate)]
            .filter(Boolean)
            .join(' · ') || 'No details yet'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {trip.memberCount} {trip.memberCount === 1 ? 'member' : 'members'}
        </ThemedText>
      </View>
    </Pressable>
  );
}

export default function TripsScreen() {
  const { user, profile } = useAuth();
  const { trips, loading, error } = useTrips(user?.uid);
  const theme = useTheme();

  if (loading) return <LoadingState label="Loading your trips…" />;
  if (error) return <ErrorState message={error.message} />;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <FlatList
        data={trips}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => <TripCard trip={item} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <ThemedText type="small" themeColor="textSecondary">
              Signed in as {profile?.displayName ?? user?.email}
            </ThemedText>
            <Link href="/profile">
              <ThemedText type="linkPrimary">Profile</ThemedText>
            </Link>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            title="No trips yet"
            hint="Create a trip and invite your group, or join with an invite code."
          />
        }
      />
      <View style={styles.footer}>
        <Link href="/trip-new" asChild>
          <Button title="Create a trip" />
        </Link>
        <Link href="/join/enter" asChild>
          <Button title="Join with code" variant="secondary" />
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.two, flexGrow: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: Spacing.two,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: 12,
    padding: Spacing.three,
  },
  cardBody: { flex: 1, gap: Spacing.half },
  footer: { padding: Spacing.three, gap: Spacing.two },
});
