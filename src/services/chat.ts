import {
  addDoc,
  collection,
  serverTimestamp,
} from 'firebase/firestore';

import { db } from './firebase';

export async function sendMessage(
  tripId: string,
  sender: { uid: string; displayName: string },
  text: string
) {
  const trimmed = text.trim();
  if (!trimmed) return;
  await addDoc(collection(db, 'trips', tripId, 'messages'), {
    senderUid: sender.uid,
    senderName: sender.displayName,
    text: trimmed,
    createdAt: serverTimestamp(),
  });
}
