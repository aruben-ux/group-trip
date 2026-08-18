import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import type { ItineraryVote } from '@/types/models';
import { db } from './firebase';

export type NewItineraryItem = {
  title: string;
  notes: string;
  location: string;
  day: string; // 'YYYY-MM-DD'
  startTime: string | null; // 'HH:mm'
};

export async function proposeItineraryItem(tripId: string, uid: string, item: NewItineraryItem) {
  await addDoc(collection(db, 'trips', tripId, 'itinerary'), {
    ...item,
    status: 'proposed',
    createdBy: uid,
    votes: { [uid]: 'up' }, // proposing implies an up-vote
    createdAt: serverTimestamp(),
  });
}

/** Set or clear the caller's vote. Rules restrict writes to their own key. */
export async function voteOnItineraryItem(
  tripId: string,
  itemId: string,
  uid: string,
  vote: ItineraryVote | null
) {
  await updateDoc(doc(db, 'trips', tripId, 'itinerary', itemId), {
    [`votes.${uid}`]: vote ?? deleteField(),
  });
}

/** Host only (enforced by rules). */
export async function setItineraryStatus(
  tripId: string,
  itemId: string,
  status: 'proposed' | 'confirmed'
) {
  await updateDoc(doc(db, 'trips', tripId, 'itinerary', itemId), { status });
}

export async function updateItineraryItem(
  tripId: string,
  itemId: string,
  updates: Partial<NewItineraryItem>
) {
  await updateDoc(doc(db, 'trips', tripId, 'itinerary', itemId), updates);
}

export async function deleteItineraryItem(tripId: string, itemId: string) {
  await deleteDoc(doc(db, 'trips', tripId, 'itinerary', itemId));
}
