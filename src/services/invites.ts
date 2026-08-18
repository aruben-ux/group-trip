import { doc, getDoc, increment, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Share } from 'react-native';

import type { Invite } from '@/types/models';
import { db } from './firebase';

export async function fetchInvite(code: string): Promise<Invite | null> {
  const snapshot = await getDoc(doc(db, 'invites', code));
  if (!snapshot.exists()) return null;
  return { code: snapshot.id, ...snapshot.data() } as Invite;
}

/**
 * Join a trip with an invite code. The member doc carries a transient
 * `inviteCode` field the security rules verify against /invites/{code}.
 */
export async function joinTrip(
  invite: Invite,
  user: { uid: string; displayName: string; photoURL: string | null }
) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'trips', invite.tripId, 'members', user.uid), {
    uid: user.uid, // duplicated from doc ID for collectionGroup('members') queries
    role: 'member',
    displayName: user.displayName,
    photoURL: user.photoURL,
    joinedAt: serverTimestamp(),
    leftAt: null,
    inviteCode: invite.code,
  });
  batch.update(doc(db, 'trips', invite.tripId), { memberCount: increment(1) });
  await batch.commit();
}

export async function shareInvite(tripName: string, code: string) {
  await Share.share({
    message:
      `Join my trip "${tripName}" on Group Trip!\n\n` +
      `Invite code: ${code}\n` +
      `Or tap: grouptrip://join/${code}\n\n` +
      `Don't have the app yet? Install it, sign up, and enter the code.`,
  });
}
