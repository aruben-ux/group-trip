import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useAuth } from '@/hooks/use-auth';
import { proposeItineraryItem } from '@/services/itinerary';

const schema = z.object({
  title: z.string().trim().min(1, 'What are you proposing?').max(100),
  day: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  startTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24h)')
    .or(z.literal('')),
  location: z.string().trim().max(120),
  notes: z.string().trim().max(500),
});

type FormValues = z.infer<typeof schema>;

export default function ItineraryNewScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', day: '', startTime: '', location: '', notes: '' },
  });

  const onSubmit = async (values: FormValues) => {
    if (!user) return;
    await proposeItineraryItem(tripId, user.uid, {
      title: values.title.trim(),
      day: values.day,
      startTime: values.startTime || null,
      location: values.location.trim(),
      notes: values.notes.trim(),
    });
    router.back();
  };

  return (
    <Screen>
      <Controller
        control={control}
        name="title"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Activity"
            placeholder="TeamLab Planets"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.title?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="day"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Day"
            placeholder="2027-03-14"
            autoCapitalize="none"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.day?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="startTime"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Start time (optional, 24h)"
            placeholder="14:30"
            autoCapitalize="none"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.startTime?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="location"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Location (optional)"
            placeholder="Toyosu, Tokyo"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.location?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="notes"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Notes (optional)"
            placeholder="Book tickets ahead — sells out fast"
            multiline
            numberOfLines={3}
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            error={errors.notes?.message}
          />
        )}
      />
      <Button title="Propose" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
    </Screen>
  );
}
