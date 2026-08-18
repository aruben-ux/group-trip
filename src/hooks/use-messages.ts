import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';

import { db } from '@/services/firebase';
import type { Message } from '@/types/models';

const PAGE_SIZE = 50;

function toMessage(d: QueryDocumentSnapshot): Message {
  // 'estimate' so our own optimistic echo (serverTimestamp still pending)
  // has a usable local timestamp instead of null.
  const data = d.data({ serverTimestamps: 'estimate' });
  return { id: d.id, ...data } as Message;
}

type PageState = {
  key: string; // tripId the state belongs to; a mismatch derives to "loading"
  live: Message[];
  older: Message[];
  hasMore: boolean;
};

/**
 * Newest PAGE_SIZE messages live via onSnapshot, older pages fetched on
 * demand. Messages are returned newest-first for an inverted FlatList.
 */
export function useMessages(tripId: string | undefined) {
  const [state, setState] = useState<PageState | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const oldestLiveDoc = useRef<QueryDocumentSnapshot | null>(null);
  const oldestLoadedDoc = useRef<QueryDocumentSnapshot | null>(null);
  const loadingMore = useRef(false);

  useEffect(() => {
    if (!tripId) return;
    oldestLiveDoc.current = null;
    oldestLoadedDoc.current = null;

    const liveQuery = query(
      collection(db, 'trips', tripId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(PAGE_SIZE)
    );
    const unsubscribe = onSnapshot(
      liveQuery,
      (snapshot) => {
        if (snapshot.docs.length > 0 && !oldestLiveDoc.current) {
          oldestLiveDoc.current = snapshot.docs[snapshot.docs.length - 1];
        }
        setState((prev) => ({
          key: tripId,
          live: snapshot.docs.map(toMessage),
          older: prev?.key === tripId ? prev.older : [],
          hasMore:
            snapshot.docs.length < PAGE_SIZE
              ? false
              : prev?.key === tripId
                ? prev.hasMore
                : true,
        }));
      },
      setError
    );
    return unsubscribe;
  }, [tripId]);

  const current = state?.key === tripId ? state : null;

  const loadOlder = useCallback(async () => {
    if (!tripId || loadingMore.current) return;
    const cursor = oldestLoadedDoc.current ?? oldestLiveDoc.current;
    if (!cursor) return;
    loadingMore.current = true;
    try {
      const olderQuery = query(
        collection(db, 'trips', tripId, 'messages'),
        orderBy('createdAt', 'desc'),
        startAfter(cursor),
        limit(PAGE_SIZE)
      );
      const snapshot = await getDocs(olderQuery);
      if (snapshot.docs.length > 0) {
        oldestLoadedDoc.current = snapshot.docs[snapshot.docs.length - 1];
      }
      setState((prev) =>
        prev?.key === tripId
          ? {
              ...prev,
              older: [...prev.older, ...snapshot.docs.map(toMessage)],
              hasMore: snapshot.docs.length >= PAGE_SIZE,
            }
          : prev
      );
    } catch (e) {
      setError(e as Error);
    } finally {
      loadingMore.current = false;
    }
  }, [tripId]);

  // Live page (newest-first), then older pages appended after it. De-dupe on
  // id: a message can appear in both when the live window slides.
  const seen = new Set<string>();
  const messages = [...(current?.live ?? []), ...(current?.older ?? [])].filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  return {
    messages,
    loading: current === null,
    hasMore: current?.hasMore ?? true,
    loadOlder,
    error,
  };
}
