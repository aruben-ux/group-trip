import type { Timestamp } from 'firebase/firestore';

export type UserProfile = {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  venmoHandle: string | null;
  paypalMeHandle: string | null;
  createdAt: Timestamp;
};

export type Trip = {
  id: string;
  name: string;
  destination: string | null;
  startDate: Timestamp | null;
  endDate: Timestamp | null;
  hostUid: string;
  activeInviteCode: string;
  memberCount: number;
  createdAt: Timestamp;
};

export type MemberRole = 'host' | 'member';

export type Member = {
  uid: string;
  role: MemberRole;
  displayName: string;
  photoURL: string | null;
  joinedAt: Timestamp;
  leftAt: Timestamp | null;
};

export type Invite = {
  code: string;
  tripId: string;
  tripName: string;
  hostName: string;
  active: boolean;
  createdBy: string;
  createdAt: Timestamp;
};

export type Message = {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAt: Timestamp;
};

export type ItineraryStatus = 'proposed' | 'confirmed';
export type ItineraryVote = 'up' | 'down';

export type ItineraryItem = {
  id: string;
  title: string;
  notes: string;
  location: string;
  /** 'YYYY-MM-DD' */
  day: string;
  /** 'HH:mm' or null for all-day */
  startTime: string | null;
  status: ItineraryStatus;
  createdBy: string;
  votes: Record<string, ItineraryVote>;
  createdAt: Timestamp;
};

export type SplitType = 'equal' | 'exact';

export type Expense = {
  id: string;
  description: string;
  amountCents: number;
  currency: 'USD';
  paidBy: string;
  splitType: SplitType;
  /** uid -> cents owed; values sum to amountCents */
  splits: Record<string, number>;
  receiptPath: string | null;
  createdBy: string;
  createdAt: Timestamp;
};

export type SettlementMethod = 'venmo' | 'paypal' | 'cash' | 'other';

export type Settlement = {
  id: string;
  fromUid: string;
  toUid: string;
  amountCents: number;
  method: SettlementMethod;
  createdAt: Timestamp;
};

export type PollStatus = 'open' | 'closed';

export type PollOption = {
  id: string;
  label: string;
};

export type Poll = {
  id: string;
  question: string;
  options: PollOption[];
  /** uid -> optionId (single-choice) */
  votes: Record<string, string>;
  multiSelect: false;
  closesAt: Timestamp | null;
  status: PollStatus;
  createdBy: string;
  createdAt: Timestamp;
};
