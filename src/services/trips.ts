import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

import { generateInviteCode } from '@/lib/inviteCode';
import { db } from './firebase';

export type NewTrip = {
  name: string;
  destination: string | null;
  startDate: Date | null;
  endDate: Date | null;
};

/**
 * Creates the trip, the host's member doc, and the invite doc in one batch
 * (rules require the trip to exist before the member doc, and batches are
 * evaluated atomically with rules seeing intra-batch state).
 */
export async function createTrip(
  host: { uid: string; displayName: string; photoURL: string | null },
  input: NewTrip
): Promise<string> {
  const tripRef = doc(collection(db, 'trips'));
  const code = generateInviteCode();
  const batch = writeBatch(db);

  batch.set(tripRef, {
    name: input.name,
    destination: input.destination,
    startDate: input.startDate ? Timestamp.fromDate(input.startDate) : null,
    endDate: input.endDate ? Timestamp.fromDate(input.endDate) : null,
    hostUid: host.uid,
    activeInviteCode: code,
    memberCount: 1,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'trips', tripRef.id, 'members', host.uid), {
    uid: host.uid, // duplicated from doc ID for collectionGroup('members') queries
    role: 'host',
    displayName: host.displayName,
    photoURL: host.photoURL,
    joinedAt: serverTimestamp(),
    leftAt: null,
  });
  batch.set(doc(db, 'invites', code), {
    tripId: tripRef.id,
    tripName: input.name,
    hostName: host.displayName,
    active: true,
    createdBy: host.uid,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return tripRef.id;
}

export async function updateTrip(
  tripId: string,
  updates: Partial<{ name: string; destination: string | null; startDate: Date | null; endDate: Date | null }>
) {
  const data: Record<string, unknown> = { ...updates };
  if ('startDate' in updates) {
    data.startDate = updates.startDate ? Timestamp.fromDate(updates.startDate) : null;
  }
  if ('endDate' in updates) {
    data.endDate = updates.endDate ? Timestamp.fromDate(updates.endDate) : null;
  }
  await updateDoc(doc(db, 'trips', tripId), data);
}

export async function deleteTrip(tripId: string) {
  // Subcollection docs are orphaned but unreachable (rules gate on the
  // member doc, and reads require the trip path anyway). Good enough for MVP.
  await deleteDoc(doc(db, 'trips', tripId));
}

/** Host regenerates the invite code, deactivating the old one. */
export async function regenerateInviteCode(
  tripId: string,
  host: { uid: string; displayName: string }
): Promise<string> {
  const tripSnapshot = await getDoc(doc(db, 'trips', tripId));
  if (!tripSnapshot.exists()) throw new Error('Trip not found');
  const trip = tripSnapshot.data();
  const newCode = generateInviteCode();

  const batch = writeBatch(db);
  batch.update(doc(db, 'invites', trip.activeInviteCode), { active: false });
  batch.set(doc(db, 'invites', newCode), {
    tripId,
    tripName: trip.name,
    hostName: host.displayName,
    active: true,
    createdBy: host.uid,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'trips', tripId), { activeInviteCode: newCode });
  await batch.commit();
  return newCode;
}

/** Leave (self) or kick (host acting on a member): tombstone, keep history. */
export async function leaveTrip(tripId: string, uid: string) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'trips', tripId, 'members', uid), { leftAt: serverTimestamp() });
  batch.update(doc(db, 'trips', tripId), { memberCount: increment(-1) });
  await batch.commit();
}
