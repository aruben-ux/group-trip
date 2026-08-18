import type { User } from 'firebase/auth';
import { create } from 'zustand';

import type { UserProfile } from '@/types/models';

type AuthState = {
  /** undefined = still restoring the session on cold start */
  user: User | null | undefined;
  profile: UserProfile | null;
  setUser: (user: User | null) => void;
  setProfile: (profile: UserProfile | null) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  user: undefined,
  profile: null,
  setUser: (user) => set({ user }),
  setProfile: (profile) => set({ profile }),
}));
