import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import { splitsAreValid } from '@/lib/balances';
import type { SettlementMethod, SplitType } from '@/types/models';
import { db } from './firebase';

export type NewExpense = {
  description: string;
  amountCents: number;
  paidBy: string;
  splitType: SplitType;
  splits: Record<string, number>;
};

export async function addExpense(tripId: string, uid: string, expense: NewExpense): Promise<string> {
  if (!splitsAreValid(expense.amountCents, expense.splits)) {
    throw new Error('Splits must sum exactly to the total amount');
  }
  const ref = await addDoc(collection(db, 'trips', tripId, 'expenses'), {
    ...expense,
    currency: 'USD',
    receiptPath: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function setExpenseReceipt(tripId: string, expenseId: string, receiptPath: string | null) {
  await updateDoc(doc(db, 'trips', tripId, 'expenses', expenseId), { receiptPath });
}

export async function deleteExpense(tripId: string, expenseId: string) {
  await deleteDoc(doc(db, 'trips', tripId, 'expenses', expenseId));
}

export async function recordSettlement(
  tripId: string,
  settlement: { fromUid: string; toUid: string; amountCents: number; method: SettlementMethod }
) {
  await addDoc(collection(db, 'trips', tripId, 'settlements'), {
    ...settlement,
    createdAt: serverTimestamp(),
  });
}
