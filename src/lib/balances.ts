/**
 * Pure expense math. All amounts are integer cents; never floats.
 * No Firebase imports — unit-testable in isolation.
 */

export type ExpenseInput = {
  amountCents: number;
  paidBy: string;
  splits: Record<string, number>;
};

export type SettlementInput = {
  fromUid: string;
  toUid: string;
  amountCents: number;
};

export type Transaction = {
  fromUid: string;
  toUid: string;
  amountCents: number;
};

/**
 * Split `amountCents` equally among `uids`. Everyone gets floor(A/n);
 * the `A mod n` leftover cents go one each to the first uids in sorted order,
 * so the result is deterministic and sums exactly to amountCents.
 */
export function splitEqually(amountCents: number, uids: string[]): Record<string, number> {
  if (uids.length === 0) throw new Error('splitEqually: no participants');
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new Error('splitEqually: amountCents must be a non-negative integer');
  }
  const sorted = [...uids].sort();
  const base = Math.floor(amountCents / sorted.length);
  const remainder = amountCents % sorted.length;
  const splits: Record<string, number> = {};
  sorted.forEach((uid, i) => {
    splits[uid] = base + (i < remainder ? 1 : 0);
  });
  return splits;
}

/** True iff the split values sum exactly to the expense amount. */
export function splitsAreValid(amountCents: number, splits: Record<string, number>): boolean {
  const values = Object.values(splits);
  if (values.length === 0) return false;
  if (values.some((v) => !Number.isInteger(v) || v < 0)) return false;
  return values.reduce((a, b) => a + b, 0) === amountCents;
}

/**
 * Net balance per uid in cents. Positive = is owed money; negative = owes.
 * Payer gains the full amount, each debtor loses their split (a payer who is
 * also in the splits map gets both lines applied). Settlements offset:
 * paying someone raises your balance, receiving lowers yours.
 * Balances always sum to zero.
 */
export function computeBalances(
  expenses: ExpenseInput[],
  settlements: SettlementInput[]
): Map<string, number> {
  const balances = new Map<string, number>();
  const add = (uid: string, delta: number) => {
    balances.set(uid, (balances.get(uid) ?? 0) + delta);
  };

  for (const expense of expenses) {
    add(expense.paidBy, expense.amountCents);
    for (const [uid, cents] of Object.entries(expense.splits)) {
      add(uid, -cents);
    }
  }
  for (const s of settlements) {
    add(s.fromUid, s.amountCents);
    add(s.toUid, -s.amountCents);
  }
  return balances;
}

/**
 * Greedy debt simplification: repeatedly match the largest debtor with the
 * largest creditor and emit a transaction for min(|debt|, |credit|).
 * Produces at most n-1 transactions. Requires balances summing to zero
 * (guaranteed by computeBalances).
 */
export function simplifyDebts(balances: Map<string, number>): Transaction[] {
  const debtors: { uid: string; amount: number }[] = [];
  const creditors: { uid: string; amount: number }[] = [];
  for (const [uid, balance] of balances) {
    if (balance < 0) debtors.push({ uid, amount: -balance });
    else if (balance > 0) creditors.push({ uid, amount: balance });
  }

  const transactions: Transaction[] = [];
  // Small n: re-sorting each round is simpler than a heap and plenty fast.
  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort((a, b) => b.amount - a.amount || a.uid.localeCompare(b.uid));
    creditors.sort((a, b) => b.amount - a.amount || a.uid.localeCompare(b.uid));
    const debtor = debtors[0];
    const creditor = creditors[0];
    const amount = Math.min(debtor.amount, creditor.amount);
    transactions.push({ fromUid: debtor.uid, toUid: creditor.uid, amountCents: amount });
    debtor.amount -= amount;
    creditor.amount -= amount;
    if (debtor.amount === 0) debtors.shift();
    if (creditor.amount === 0) creditors.shift();
  }
  return transactions;
}

/** "$12.34" formatting for integer cents. */
export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Cents as a plain dollars string for payment links, e.g. 1250 -> "12.50" */
export function centsToDollarString(cents: number): string {
  return (cents / 100).toFixed(2);
}
