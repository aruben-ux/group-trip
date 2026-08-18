import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { isValidInviteCodeFormat, normalizeInviteCode } from '@/lib/inviteCode';
import { fetchInvite, joinTrip } from '@/services/invites';
import type { Invite } from '@/types/models';

/**
 * Invite landing screen. Reached by the grouptrip://join/CODE deep link or
 * by "Join with code" (which routes here as /join/enter for manual entry).
 */
export default function JoinScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user, profile } = useAuth();
  const { code: rawCode } = useLocalSearchParams<{ code: string }>();

  const initialCode = rawCode && rawCode !== 'enter' ? normalizeInviteCode(rawCode) : '';
  const [typedCode, setTypedCode] = useState(initialCode);
  const [invite, setInvite] = useState<Invite | null | 'loading'>(
    isValidInviteCodeFormat(initialCode) ? 'loading' : null
  );
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const applyLookup = (found: Invite | null) => {
    if (!found || !found.active) {
      setInvite(null);
      setError('That invite code is invalid or no longer active. Ask the host for a new one.');
      return;
    }
    setInvite(found);
  };

  // Manual entry (event handler, so synchronous setState is fine).
  const lookUp = (code: string) => {
    setError(null);
    setInvite('loading');
    fetchInvite(code)
      .catch(() => null)
      .then(applyLookup);
  };

  useEffect(() => {
    // Initial state is already 'loading' for a deep-linked code; state is
    // only touched inside the promise callback.
    if (isValidInviteCodeFormat(initialCode)) {
      fetchInvite(initialCode)
        .catch(() => null)
        .then(applyLookup);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for the deep-linked code
  }, []);

  const join = async () => {
    if (!user || !invite || invite === 'loading') return;
    setJoining(true);
    setError(null);
    try {
      await joinTrip(invite, {
        uid: user.uid,
        displayName: profile?.displayName ?? user.displayName ?? 'Traveler',
        photoURL: profile?.photoURL ?? null,
      });
      router.replace(`/trips/${invite.tripId}/chat`);
    } catch (e: unknown) {
      // Already a member? Just go to the trip.
      if ((e as { code?: string }).code === 'permission-denied') {
        try {
          router.replace(`/trips/${invite.tripId}/chat`);
          return;
        } catch {
          /* fall through to the generic error */
        }
      }
      setError('Could not join the trip. The code may have been regenerated — ask the host.');
      setJoining(false);
    }
  };

  if (invite === 'loading') return <LoadingState label="Looking up your invite…" />;

  return (
    <Screen>
      {invite ? (
        <>
          <ThemedText type="subtitle">{invite.tripName}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {invite.hostName} invited you to join this trip.
          </ThemedText>
          <Button title="Join trip" loading={joining} onPress={join} />
        </>
      ) : (
        <>
          <ThemedText type="subtitle">Join a trip</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Enter the 8-character invite code the host shared with you.
          </ThemedText>
          <TextField
            label="Invite code"
            placeholder="X7K2M9PQ"
            autoCapitalize="characters"
            autoCorrect={false}
            value={typedCode}
            onChangeText={(t) => setTypedCode(normalizeInviteCode(t))}
          />
          <Button
            title="Look up invite"
            disabled={!isValidInviteCodeFormat(typedCode)}
            onPress={() => lookUp(typedCode)}
          />
        </>
      )}
      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
    </Screen>
  );
}
