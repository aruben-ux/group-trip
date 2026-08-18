import {
  collection,
  collectionGroup,
  doc,
  documentId,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { db } from '@/services/firebase';
import type { Member, Trip } from '@/types/models';

/**
 * All trips the user is an active member of. Membership docs come from a
 * collectionGroup query on the duplicated `uid` field; trip docs are then
 * fetched in chunks of 10 (Firestore 'in' query limit).
 */
export function useTrips(uid: string | undefined) {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!uid) return;
    const membershipQuery = query(collectionGroup(db, 'members'), where('uid', '==', uid));
    const unsubscribe = onSnapshot(
      membershipQuery,
      async (snapshot) => {
        try {
          const tripIds = snapshot.docs
            .filter((d) => d.data().leftAt == null)
            .map((d) => d.ref.parent.parent!.id);
          if (tripIds.length === 0) {
            setTrips([]);
            return;
          }
          const chunks: string[][] = [];
          for (let i = 0; i < tripIds.length; i += 10) chunks.push(tripIds.slice(i, i + 10));
          const results = await Promise.all(
            chunks.map((chunk) =>
              getDocs(query(collection(db, 'trips'), where(documentId(), 'in', chunk)))
            )
          );
          const loaded = results
            .flatMap((r) => r.docs)
            .map((d) => ({ id: d.id, ...d.data() }) as Trip)
            .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
          setTrips(loaded);
        } catch (e) {
          setError(e as Error);
        }
      },
      setError
    );
    return unsubscribe;
  }, [uid]);

  return { trips, loading: trips === null, error };
}

/** Live subscription to a single trip doc. */
export function useTrip(tripId: string | undefined) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!tripId) return;
    const unsubscribe = onSnapshot(
      doc(db, 'trips', tripId),
      (snapshot) => {
        setTrip(snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as Trip) : null);
        setLoading(false);
      },
      (e) => {
        setError(e);
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [tripId]);

  return { trip, loading, error };
}

/** Live member list for a trip (active members first, tombstoned kept for names). */
export function useMembers(tripId: string | undefined) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!tripId) return;
    const membersQuery = query(collection(db, 'trips', tripId, 'members'), orderBy('joinedAt'));
    const unsubscribe = onSnapshot(
      membersQuery,
      (snapshot) => {
        setMembers(snapshot.docs.map((d) => ({ uid: d.id, ...d.data() }) as Member));
      },
      setError
    );
    return unsubscribe;
  }, [tripId]);

  const active = members?.filter((m) => m.leftAt == null) ?? null;
  return { members, activeMembers: active, loading: members === null, error };
}
