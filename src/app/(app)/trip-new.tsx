import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { createTrip } from '@/services/trips';

const dateString = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .or(z.literal(''));

const schema = z
  .object({
    name: z.string().trim().min(1, 'Give the trip a name').max(80),
    destination: z.string().trim().max(80),
    startDate: dateString,
    endDate: dateString,
  })
  .refine((v) => !v.startDate || !v.endDate || v.startDate <= v.endDate, {
    message: 'End date is before the start date',
    path: ['endDate'],
  });

type FormValues = z.infer<typeof schema>;

/** 'YYYY-MM-DD' at local noon avoids off-by-one-day from timezone shifts. */
function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export default function TripNewScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user, profile } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', destination: '', startDate: '', endDate: '' },
  });

  const onSubmit = async (values: FormValues) => {
    if (!user) return;
    setSubmitError(null);
    try {
      const tripId = await createTrip(
        {
          uid: user.uid,
          displayName: profile?.displayName ?? user.displayName ?? 'Host',
          photoURL: profile?.photoURL ?? null,
        },
        {
          name: values.name.trim(),
          destination: values.destination.trim() || null,
          startDate: values.startDate ? parseLocalDate(values.startDate) : null,
          endDate: values.endDate ? parseLocalDate(values.endDate) : null,
        }
      );
      router.dismiss();
      router.push(`/trips/${tripId}/settings`);
    } catch {
      setSubmitError('Could not create the trip. Please try again.');
    }
  };

  return (
    <Screen>
      <Controller
        control={control}
        name="name"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Trip name"
            placeholder="Tokyo 2027"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.name?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="destination"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Destination (optional)"
            placeholder="Tokyo, Japan"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.destination?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="startDate"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Start date (optional)"
            placeholder="2027-03-12"
            autoCapitalize="none"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.startDate?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="endDate"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="End date (optional)"
            placeholder="2027-03-19"
            autoCapitalize="none"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.endDate?.message}
          />
        )}
      />
      {submitError ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {submitError}
        </ThemedText>
      ) : null}
      <Button title="Create trip" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
    </Screen>
  );
}
