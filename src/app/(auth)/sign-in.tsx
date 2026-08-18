import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { AppleSignInButton } from '@/components/auth/apple-sign-in-button';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { signInWithEmail } from '@/services/auth';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});

type FormValues = z.infer<typeof schema>;

export default function SignInScreen() {
  const theme = useTheme();
  const { joinCode } = useLocalSearchParams<{ joinCode?: string }>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      await signInWithEmail(values.email.trim(), values.password);
      // (auth)/_layout redirects once auth state lands.
    } catch {
      setSubmitError('Sign-in failed. Check your email and password.');
    }
  };

  const query = joinCode ? { joinCode } : undefined;

  return (
    <Screen>
      <ThemedText type="subtitle">Welcome back</ThemedText>
      {joinCode ? (
        <ThemedText type="small" themeColor="textSecondary">
          Sign in to join the trip you were invited to.
        </ThemedText>
      ) : null}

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
            autoComplete="current-password"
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

      <Button title="Sign in" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
      <GoogleSignInButton />
      <AppleSignInButton />

      <View style={{ gap: Spacing.one, alignItems: 'center' }}>
        <Link href={{ pathname: '/sign-up', params: query }}>
          <ThemedText type="linkPrimary">New here? Create an account</ThemedText>
        </Link>
        <Link href="/forgot-password">
          <ThemedText type="link" themeColor="textSecondary">
            Forgot password?
          </ThemedText>
        </Link>
      </View>
    </Screen>
  );
}
