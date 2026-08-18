import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  OAuthProvider,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';

import { auth, db } from './firebase';

export async function signUpWithEmail(email: string, password: string, displayName: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName });
  await ensureUserDoc(user, displayName);
  return user;
}

export async function signInWithEmail(email: string, password: string) {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  await ensureUserDoc(user);
  return user;
}

export async function signInWithGoogleIdToken(idToken: string) {
  const credential = GoogleAuthProvider.credential(idToken);
  const { user } = await signInWithCredential(auth, credential);
  await ensureUserDoc(user);
  return user;
}

export async function signInWithAppleIdToken(identityToken: string, rawNonce: string) {
  const provider = new OAuthProvider('apple.com');
  const credential = provider.credential({ idToken: identityToken, rawNonce });
  const { user } = await signInWithCredential(auth, credential);
  await ensureUserDoc(user);
  return user;
}

export function resetPassword(email: string) {
  return sendPasswordResetEmail(auth, email);
}

export function signOut() {
  return firebaseSignOut(auth);
}

/** App Store requirement: users must be able to delete their account. */
export async function deleteAccount() {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  await deleteDoc(doc(db, 'users', user.uid));
  await deleteUser(user);
}

/** Creates users/{uid} on first sign-in; no-op afterwards. */
export async function ensureUserDoc(user: User, displayName?: string) {
  const ref = doc(db, 'users', user.uid);
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) return;
  await setDoc(ref, {
    displayName: displayName ?? user.displayName ?? user.email?.split('@')[0] ?? 'Traveler',
    email: user.email ?? '',
    photoURL: user.photoURL ?? null,
    venmoHandle: null,
    paypalMeHandle: null,
    createdAt: serverTimestamp(),
  });
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<{
    displayName: string;
    photoURL: string | null;
    venmoHandle: string | null;
    paypalMeHandle: string | null;
  }>
) {
  await setDoc(doc(db, 'users', uid), updates, { merge: true });
  if (updates.displayName && auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName: updates.displayName });
  }
}
