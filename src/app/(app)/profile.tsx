import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { deleteAccount, signOut, updateUserProfile } from '@/services/auth';

const schema = z.object({
  displayName: z.string().trim().min(1, 'Enter your name').max(50),
  venmoHandle: z
    .string()
    .trim()
    .regex(/^[\w-]*$/, 'Just the handle, no @ or URL')
    .max(50),
  paypalMeHandle: z
    .string()
    .trim()
    .regex(/^[\w-]*$/, 'Just the handle from paypal.me/<handle>')
    .max(50),
});

type FormValues = z.infer<typeof schema>;

export default function ProfileScreen() {
  const theme = useTheme();
  const { user, profile } = useAuth();
  const [saved, setSaved] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: {
      displayName: profile?.displayName ?? '',
      venmoHandle: profile?.venmoHandle ?? '',
      paypalMeHandle: profile?.paypalMeHandle ?? '',
    },
  });

  const onSubmit = async (values: FormValues) => {
    if (!user) return;
    setSaved(false);
    await updateUserProfile(user.uid, {
      displayName: values.displayName.trim(),
      venmoHandle: values.venmoHandle.trim() || null,
      paypalMeHandle: values.paypalMeHandle.trim() || null,
    });
    setSaved(true);
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account. Trips you host will be left without a host.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount();
            } catch {
              Alert.alert(
                'Sign in again first',
                'Account deletion needs a recent sign-in. Sign out, sign back in, and try again.'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        {user?.email}
      </ThemedText>

      <Controller
        control={control}
        name="displayName"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Display name"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.displayName?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="venmoHandle"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Venmo handle (for settle-up links)"
            placeholder="your-venmo-username"
            autoCapitalize="none"
            autoCorrect={false}
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.venmoHandle?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="paypalMeHandle"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="PayPal.me handle (for settle-up links)"
            placeholder="YourPayPalMe"
            autoCapitalize="none"
            autoCorrect={false}
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.paypalMeHandle?.message}
          />
        )}
      />
      {saved ? (
        <ThemedText type="small" style={{ color: theme.success }}>
          Saved
        </ThemedText>
      ) : null}
      <Button title="Save" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
      <Button title="Sign out" variant="secondary" onPress={() => signOut()} />
      <Button title="Delete account" variant="ghost" onPress={confirmDelete} />
    </Screen>
  );
}
