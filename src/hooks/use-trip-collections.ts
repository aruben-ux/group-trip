import {
  collection,
  onSnapshot,
  orderBy,
  query,
  type QueryConstraint,
} from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';

import { computeBalances, simplifyDebts } from '@/lib/balances';
import { db } from '@/services/firebase';
import type { Expense, ItineraryItem, Poll, Settlement } from '@/types/models';

function useTripSubcollection<T>(
  tripId: string | undefined,
  name: string,
  ...constraints: QueryConstraint[]
) {
  // State is keyed by tripId so switching trips derives back to "loading"
  // without a reset-setState inside the effect body.
  const [state, setState] = useState<{ key: string; docs: T[] } | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!tripId) return;
    const q = query(collection(db, 'trips', tripId, name), ...constraints);
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setState({
          key: tripId,
          docs: snapshot.docs.map(
            (d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }) as T
          ),
        });
      },
      setError
    );
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- constraints are stable per call site
  }, [tripId, name]);

  const docs = state && state.key === tripId ? state.docs : null;
  return { docs, loading: docs === null, error };
}

export function useItinerary(tripId: string | undefined) {
  const { docs, loading, error } = useTripSubcollection<ItineraryItem>(
    tripId,
    'itinerary',
    orderBy('day')
  );
  // Within a day, timed items sort by startTime with all-day items first;
  // done client-side to avoid a composite index.
  const items = docs
    ? [...docs].sort(
        (a, b) => a.day.localeCompare(b.day) || (a.startTime ?? '').localeCompare(b.startTime ?? '')
      )
    : null;
  return { items, loading, error };
}

export function usePolls(tripId: string | undefined) {
  const { docs, loading, error } = useTripSubcollection<Poll>(
    tripId,
    'polls',
    orderBy('createdAt', 'desc')
  );
  return { polls: docs, loading, error };
}

export function useExpenses(tripId: string | undefined) {
  const expenses = useTripSubcollection<Expense>(tripId, 'expenses', orderBy('createdAt', 'desc'));
  const settlements = useTripSubcollection<Settlement>(
    tripId,
    'settlements',
    orderBy('createdAt', 'desc')
  );

  const balances = useMemo(() => {
    if (!expenses.docs || !settlements.docs) return null;
    return computeBalances(expenses.docs, settlements.docs);
  }, [expenses.docs, settlements.docs]);

  const suggestedSettlements = useMemo(
    () => (balances ? simplifyDebts(balances) : null),
    [balances]
  );

  return {
    expenses: expenses.docs,
    settlements: settlements.docs,
    balances,
    suggestedSettlements,
    loading: expenses.loading || settlements.loading,
    error: expenses.error ?? settlements.error,
  };
}
