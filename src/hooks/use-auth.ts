import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect } from 'react';

import { auth, db } from '@/services/firebase';
import { useAuthStore } from '@/stores/authStore';
import type { UserProfile } from '@/types/models';

/**
 * Mount once at the root. Feeds Firebase auth state + the user's profile doc
 * into the zustand store everything else reads from.
 */
export function useAuthListener() {
  const setUser = useAuthStore((s) => s.setUser);
  const setProfile = useAuthStore((s) => s.setProfile);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setUser(user);
      unsubscribeProfile?.();
      unsubscribeProfile = undefined;
      if (user) {
        unsubscribeProfile = onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
          setProfile(
            snapshot.exists() ? ({ uid: snapshot.id, ...snapshot.data() } as UserProfile) : null
          );
        });
      } else {
        setProfile(null);
      }
    });
    return () => {
      unsubscribeAuth();
      unsubscribeProfile?.();
    };
  }, [setUser, setProfile]);
}

export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  return { user, profile, initializing: user === undefined };
}
