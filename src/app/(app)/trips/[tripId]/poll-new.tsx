import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { createPoll } from '@/services/polls';

export default function PollNewScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setOption = (index: number, value: string) =>
    setOptions((prev) => prev.map((o, i) => (i === index ? value : o)));

  const submit = async () => {
    if (!user) return;
    const cleaned = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim()) {
      setError('Enter a question');
      return;
    }
    if (cleaned.length < 2) {
      setError('Add at least two options');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await createPoll(tripId, user.uid, question, cleaned);
      router.back();
    } catch {
      setError('Could not create the poll. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <TextField
        label="Question"
        placeholder="Where should we eat Friday night?"
        value={question}
        onChangeText={setQuestion}
      />
      {options.map((option, i) => (
        <TextField
          key={i}
          label={`Option ${i + 1}`}
          value={option}
          onChangeText={(v) => setOption(i, v)}
        />
      ))}
      {options.length < 8 ? (
        <Button
          title="Add option"
          variant="ghost"
          onPress={() => setOptions((prev) => [...prev, ''])}
        />
      ) : null}
      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
      <Button title="Create poll" loading={submitting} onPress={submit} />
    </Screen>
  );
}
