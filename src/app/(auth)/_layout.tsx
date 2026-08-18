import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/hooks/use-auth';

export default function AuthLayout() {
  const { user } = useAuth();
  // Preserved by sign-in/sign-up when the user arrived via an invite deep
  // link before authenticating.
  const { joinCode } = useLocalSearchParams<{ joinCode?: string }>();

  if (user) {
    return <Redirect href={joinCode ? `/join/${joinCode}` : '/'} />;
  }

  return (
    <Stack screenOptions={{ headerShown: true, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
      <Stack.Screen name="sign-up" options={{ title: 'Create account' }} />
      <Stack.Screen name="forgot-password" options={{ title: 'Reset password' }} />
    </Stack>
  );
}
