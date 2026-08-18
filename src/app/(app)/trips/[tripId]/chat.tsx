import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useMessages } from '@/hooks/use-messages';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime } from '@/lib/dates';
import { sendMessage } from '@/services/chat';
import type { Message } from '@/types/models';

function MessageBubble({ message, mine }: { message: Message; mine: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.bubbleRow, mine && styles.bubbleRowMine]}>
      <View
        style={[
          styles.bubble,
          { backgroundColor: mine ? theme.tint : theme.backgroundElement },
        ]}
      >
        {!mine ? (
          <ThemedText type="smallBold" themeColor="textSecondary">
            {message.senderName}
          </ThemedText>
        ) : null}
        <ThemedText style={{ color: mine ? theme.onTint : theme.text }}>{message.text}</ThemedText>
        <ThemedText
          type="small"
          style={{ color: mine ? theme.onTint : theme.textSecondary, opacity: 0.7, fontSize: 11 }}
        >
          {message.createdAt ? formatDateTime(message.createdAt) : 'sending…'}
        </ThemedText>
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { user, profile } = useAuth();
  const { messages, loading, hasMore, loadOlder, error } = useMessages(tripId);
  const [draft, setDraft] = useState('');
  const theme = useTheme();

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error.message} />;

  const send = () => {
    if (!user || !draft.trim()) return;
    // Optimistic: the onSnapshot echo renders it immediately; clear the input now.
    sendMessage(tripId, { uid: user.uid, displayName: profile?.displayName ?? 'Me' }, draft);
    setDraft('');
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <FlatList
        inverted
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <MessageBubble message={item} mine={item.senderUid === user?.uid} />}
        contentContainerStyle={styles.list}
        onEndReached={hasMore ? loadOlder : undefined}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          <View style={styles.emptyFlip}>
            <EmptyState title="No messages yet" hint="Say hi to the group!" />
          </View>
        }
      />
      <View style={[styles.composer, { borderTopColor: theme.border }]}>
        <TextInput
          style={[
            styles.input,
            { color: theme.text, backgroundColor: theme.backgroundElement },
          ]}
          placeholder="Message the group"
          placeholderTextColor={theme.textSecondary}
          value={draft}
          onChangeText={setDraft}
          multiline
        />
        <Pressable
          onPress={send}
          disabled={!draft.trim()}
          style={({ pressed }) => [
            styles.sendButton,
            { backgroundColor: theme.tint, opacity: !draft.trim() ? 0.4 : pressed ? 0.8 : 1 },
          ]}
        >
          <Ionicons name="arrow-up" size={20} color={theme.onTint} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.two, flexGrow: 1 },
  emptyFlip: { flex: 1, transform: [{ scaleY: -1 }] }, // un-flip inside inverted list
  bubbleRow: { flexDirection: 'row' },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '80%',
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: 2,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    padding: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    fontSize: 16,
    maxHeight: 120,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
