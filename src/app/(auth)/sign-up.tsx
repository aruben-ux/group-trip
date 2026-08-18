import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { AppleSignInButton } from '@/components/auth/apple-sign-in-button';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { signUpWithEmail } from '@/services/auth';

const schema = z.object({
  displayName: z.string().trim().min(1, 'Enter your name').max(50),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
});

type FormValues = z.infer<typeof schema>;

export default function SignUpScreen() {
  const theme = useTheme();
  const { joinCode } = useLocalSearchParams<{ joinCode?: string }>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: '', email: '', password: '' },
  });

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      await signUpWithEmail(values.email.trim(), values.password, values.displayName.trim());
    } catch (e: unknown) {
      const code = (e as { code?: string }).code;
      setSubmitError(
        code === 'auth/email-already-in-use'
          ? 'That email is already registered. Try signing in instead.'
          : 'Could not create the account. Please try again.'
      );
    }
  };

  return (
    <Screen>
      <ThemedText type="subtitle">Create account</ThemedText>
      {joinCode ? (
        <ThemedText type="small" themeColor="textSecondary">
          Create an account to join the trip you were invited to.
        </ThemedText>
      ) : null}

      <Controller
        control={control}
        name="displayName"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Your name"
            autoComplete="name"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.displayName?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.email?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Password"
            secureTextEntry
            autoComplete="new-password"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.password?.message}
          />
        )}
      />
      {submitError ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {submitError}
        </ThemedText>
      ) : null}

      <Button title="Create account" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
      <GoogleSignInButton />
      <AppleSignInButton />

      <Link href={{ pathname: '/sign-in', params: joinCode ? { joinCode } : undefined }} style={{ alignSelf: 'center' }}>
        <ThemedText type="linkPrimary">Already have an account? Sign in</ThemedText>
      </Link>
    </Screen>
  );
}
