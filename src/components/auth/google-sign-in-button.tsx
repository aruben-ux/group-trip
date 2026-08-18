import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { signInWithGoogleIdToken } from '@/services/auth';

WebBrowser.maybeCompleteAuthSession();

const clientIds = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
};

export function GoogleSignInButton() {
  const [busy, setBusy] = useState(false);
  const [request, , promptAsync] = Google.useIdTokenAuthRequest(clientIds);

  const signIn = async () => {
    setBusy(true);
    try {
      const result = await promptAsync();
      if (result?.type === 'success' && result.params.id_token) {
        await signInWithGoogleIdToken(result.params.id_token);
      }
    } finally {
      setBusy(false);
    }
  };

  // Hide until OAuth client IDs are configured in .env.
  if (!clientIds.webClientId) return null;

  return (
    <Button
      title="Continue with Google"
      variant="secondary"
      disabled={!request}
      loading={busy}
      onPress={signIn}
    />
  );
}
