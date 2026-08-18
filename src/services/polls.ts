import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import { db } from './firebase';

export async function createPoll(tripId: string, uid: string, question: string, options: string[]) {
  const cleaned = options.map((o) => o.trim()).filter(Boolean);
  if (cleaned.length < 2) throw new Error('A poll needs at least 2 options');
  await addDoc(collection(db, 'trips', tripId, 'polls'), {
    question: question.trim(),
    options: cleaned.map((label, i) => ({ id: `opt${i}`, label })),
    votes: {},
    multiSelect: false,
    closesAt: null,
    status: 'open',
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
}

/** Set or clear the caller's vote. Rules restrict writes to their own key. */
export async function voteOnPoll(tripId: string, pollId: string, uid: string, optionId: string | null) {
  await updateDoc(doc(db, 'trips', tripId, 'polls', pollId), {
    [`votes.${uid}`]: optionId ?? deleteField(),
  });
}

/** Poll author or host (enforced by rules). */
export async function closePoll(tripId: string, pollId: string) {
  await updateDoc(doc(db, 'trips', tripId, 'polls', pollId), { status: 'closed' });
}

export async function deletePoll(tripId: string, pollId: string) {
  await deleteDoc(doc(db, 'trips', tripId, 'polls', pollId));
}
