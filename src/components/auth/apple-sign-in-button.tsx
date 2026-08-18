import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { signInWithAppleIdToken } from '@/services/auth';

/**
 * Native Sign in with Apple (iOS only; required by App Store Guideline 4.8
 * because we also offer Google). Requires a dev build — the button hides
 * itself in Expo Go and on Android.
 */
export function AppleSignInButton() {
  const colorScheme = useColorScheme();
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      AppleAuthentication.isAvailableAsync().then(setAvailable).catch(() => setAvailable(false));
    }
  }, []);

  if (!available) return null;

  const signIn = async () => {
    // Nonce ties the Apple credential to this Firebase sign-in attempt.
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawNonce
    );
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
      if (credential.identityToken) {
        await signInWithAppleIdToken(credential.identityToken, rawNonce);
      }
    } catch (e: unknown) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      throw e;
    }
  };

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        colorScheme === 'dark'
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={10}
      style={{ height: 48 }}
      onPress={signIn}
    />
  );
}
