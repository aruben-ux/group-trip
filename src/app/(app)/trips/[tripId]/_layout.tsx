import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs, useLocalSearchParams } from 'expo-router';

import { LoadingState } from '@/components/ui/states';
import { useTrip } from '@/hooks/use-trips';
import { useTheme } from '@/hooks/use-theme';

export default function TripLayout() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { trip, loading, error } = useTrip(tripId);
  const theme = useTheme();

  if (loading) return <LoadingState label="Opening trip…" />;
  // permission-denied or missing doc = not a member (rules deny reads).
  if (error || !trip) return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        headerTitle: trip.name,
        tabBarActiveTintColor: theme.tint,
      }}
    >
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubbles-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="itinerary"
        options={{
          title: 'Itinerary',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="expenses"
        options={{
          title: 'Expenses',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cash-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="polls"
        options={{
          title: 'Polls',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Group',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" color={color} size={size} />
          ),
        }}
      />
      {/* Modals and detail screens live outside the tab bar */}
      <Tabs.Screen name="itinerary-new" options={{ href: null, title: 'Propose plan' }} />
      <Tabs.Screen name="poll-new" options={{ href: null, title: 'New poll' }} />
      <Tabs.Screen name="expense-new" options={{ href: null, title: 'Add expense' }} />
      <Tabs.Screen name="expense/[expenseId]" options={{ href: null, title: 'Expense' }} />
      <Tabs.Screen name="settle-up" options={{ href: null, title: 'Settle up' }} />
    </Tabs>
  );
}
