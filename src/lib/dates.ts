import { format } from 'date-fns';
import type { Timestamp } from 'firebase/firestore';

/** "Mar 12 – 19, 2027" / "Mar 30 – Apr 2, 2027" / "Mar 12, 2027" / null */
export function formatTripDates(start: Timestamp | null, end: Timestamp | null): string | null {
  if (!start) return null;
  const s = start.toDate();
  if (!end) return format(s, 'MMM d, yyyy');
  const e = end.toDate();
  if (s.getFullYear() === e.getFullYear()) {
    if (s.getMonth() === e.getMonth()) {
      return `${format(s, 'MMM d')} – ${format(e, 'd, yyyy')}`;
    }
    return `${format(s, 'MMM d')} – ${format(e, 'MMM d, yyyy')}`;
  }
  return `${format(s, 'MMM d, yyyy')} – ${format(e, 'MMM d, yyyy')}`;
}

/** 'YYYY-MM-DD' -> "Friday, Mar 12" (parsed as local time, not UTC) */
export function formatItineraryDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return format(new Date(y, m - 1, d), 'EEEE, MMM d');
}

/** Timestamp -> "3:42 PM" */
export function formatTime(ts: Timestamp): string {
  return format(ts.toDate(), 'p');
}

/** Timestamp -> "Mar 12, 3:42 PM" */
export function formatDateTime(ts: Timestamp): string {
  return format(ts.toDate(), 'MMM d, p');
}
