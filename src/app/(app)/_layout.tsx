import { Redirect, Stack, useGlobalSearchParams, usePathname } from 'expo-router';

import { useAuth } from '@/hooks/use-auth';

export default function AppLayout() {
  const { user } = useAuth();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ code?: string }>();

  if (!user) {
    // Arriving on /join/CODE while signed out: bounce to sign-in and carry
    // the code so the auth layout can return the user to the join screen.
    const joinCode = pathname.startsWith('/join/') ? params.code : undefined;
    return <Redirect href={joinCode ? { pathname: '/sign-in', params: { joinCode } } : '/sign-in'} />;
  }

  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'My trips' }} />
      <Stack.Screen name="trip-new" options={{ title: 'New trip', presentation: 'modal' }} />
      <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      <Stack.Screen name="join/[code]" options={{ title: 'Join trip' }} />
      <Stack.Screen name="trips/[tripId]" options={{ headerShown: false }} />
    </Stack>
  );
}
