import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { resetPassword } from '@/services/auth';

const schema = z.object({ email: z.string().email('Enter a valid email') });
type FormValues = z.infer<typeof schema>;

export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const [sent, setSent] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      await resetPassword(values.email.trim());
      setSent(true);
    } catch {
      setSubmitError('Could not send the reset email. Check the address and try again.');
    }
  };

  return (
    <Screen>
      <ThemedText type="subtitle">Reset password</ThemedText>
      {sent ? (
        <ThemedText>
          Done — check your inbox for a password reset link, then come back and sign in.
        </ThemedText>
      ) : (
        <>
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
          {submitError ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {submitError}
            </ThemedText>
          ) : null}
          <Button title="Send reset email" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
        </>
      )}
    </Screen>
  );
}
