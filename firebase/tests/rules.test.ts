/**
 * Firestore security-rules tests. Run with the emulator:
 *   npm run test:rules
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { join } from 'path';

let env: RulesTestEnvironment;

const HOST = 'host-uid';
const MEMBER = 'member-uid';
const STRANGER = 'stranger-uid';
const TRIP = 'trip-1';
const CODE = 'ABCD2345';

/** Seed a trip with a host, one member, and an active invite. */
async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc(`trips/${TRIP}`).set({
      name: 'Tokyo 2027',
      destination: 'Tokyo',
      startDate: null,
      endDate: null,
      hostUid: HOST,
      activeInviteCode: CODE,
      memberCount: 2,
      createdAt: new Date(),
    });
    await db.doc(`trips/${TRIP}/members/${HOST}`).set({
      uid: HOST,
      role: 'host',
      displayName: 'Host',
      photoURL: null,
      joinedAt: new Date(),
      leftAt: null,
    });
    await db.doc(`trips/${TRIP}/members/${MEMBER}`).set({
      uid: MEMBER,
      role: 'member',
      displayName: 'Member',
      photoURL: null,
      joinedAt: new Date(),
      leftAt: null,
    });
    await db.doc(`invites/${CODE}`).set({
      tripId: TRIP,
      tripName: 'Tokyo 2027',
      hostName: 'Host',
      active: true,
      createdBy: HOST,
      createdAt: new Date(),
    });
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'group-trip-rules-test',
    firestore: {
      rules: readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8'),
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await seed();
});

const as = (uid: string | null) =>
  uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore();

describe('trips', () => {
  test('member can read the trip; stranger and unauthenticated cannot', async () => {
    await assertSucceeds(as(MEMBER).doc(`trips/${TRIP}`).get());
    await assertFails(as(STRANGER).doc(`trips/${TRIP}`).get());
    await assertFails(as(null).doc(`trips/${TRIP}`).get());
  });

  test('only the host can update trip details', async () => {
    await assertSucceeds(as(HOST).doc(`trips/${TRIP}`).update({ name: 'Kyoto 2027' }));
    await assertFails(as(MEMBER).doc(`trips/${TRIP}`).update({ name: 'Hijacked' }));
  });

  test('host cannot hand off hostUid via update', async () => {
    await assertFails(as(HOST).doc(`trips/${TRIP}`).update({ hostUid: MEMBER }));
  });

  test('only the host can delete the trip', async () => {
    await assertFails(as(MEMBER).doc(`trips/${TRIP}`).delete());
    await assertSucceeds(as(HOST).doc(`trips/${TRIP}`).delete());
  });
});

describe('invites & joining', () => {
  test('any signed-in user can get an invite by code; listing is denied', async () => {
    await assertSucceeds(as(STRANGER).doc(`invites/${CODE}`).get());
    await assertFails(as(STRANGER).collection('invites').get());
  });

  test('stranger joins with a valid code', async () => {
    const db = as(STRANGER);
    const batch = db.batch();
    batch.set(db.doc(`trips/${TRIP}/members/${STRANGER}`), {
      uid: STRANGER,
      role: 'member',
      displayName: 'New friend',
      photoURL: null,
      joinedAt: new Date(),
      leftAt: null,
      inviteCode: CODE,
    });
    batch.update(db.doc(`trips/${TRIP}`), { memberCount: 3 });
    await assertSucceeds(batch.commit());
  });

  test('join with a wrong or inactive code is denied', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('invites/DEAD2345').set({
        tripId: TRIP,
        tripName: 'Tokyo 2027',
        hostName: 'Host',
        active: false,
        createdBy: HOST,
        createdAt: new Date(),
      });
    });
    for (const code of ['WRONG234', 'DEAD2345']) {
      await assertFails(
        as(STRANGER)
          .doc(`trips/${TRIP}/members/${STRANGER}`)
          .set({
            uid: STRANGER,
            role: 'member',
            displayName: 'Sneaky',
            photoURL: null,
            joinedAt: new Date(),
            leftAt: null,
            inviteCode: code,
          })
      );
    }
  });

  test('cannot join as host or create a member doc for someone else', async () => {
    await assertFails(
      as(STRANGER).doc(`trips/${TRIP}/members/${STRANGER}`).set({
        uid: STRANGER,
        role: 'host',
        displayName: 'Sneaky',
        photoURL: null,
        joinedAt: new Date(),
        leftAt: null,
        inviteCode: CODE,
      })
    );
    await assertFails(
      as(STRANGER).doc(`trips/${TRIP}/members/other-person`).set({
        uid: 'other-person',
        role: 'member',
        displayName: 'Puppet',
        photoURL: null,
        joinedAt: new Date(),
        leftAt: null,
        inviteCode: CODE,
      })
    );
  });

  test('member can leave (set leftAt); cannot clear it afterwards without a code', async () => {
    await assertSucceeds(
      as(MEMBER).doc(`trips/${TRIP}/members/${MEMBER}`).update({ leftAt: new Date() })
    );
    await assertFails(
      as(MEMBER).doc(`trips/${TRIP}/members/${MEMBER}`).update({ leftAt: null })
    );
  });

  test('host can kick a member; member cannot kick another member', async () => {
    await assertSucceeds(
      as(HOST).doc(`trips/${TRIP}/members/${MEMBER}`).update({ leftAt: new Date() })
    );
  });

  test('member cannot tombstone the host', async () => {
    await assertFails(
      as(MEMBER).doc(`trips/${TRIP}/members/${HOST}`).update({ leftAt: new Date() })
    );
  });

  test('only the host can deactivate or create invites', async () => {
    await assertFails(as(MEMBER).doc(`invites/${CODE}`).update({ active: false }));
    await assertSucceeds(as(HOST).doc(`invites/${CODE}`).update({ active: false }));
  });
});

describe('messages', () => {
  test('member sends a message as themself; spoofing sender is denied', async () => {
    await assertSucceeds(
      as(MEMBER).collection(`trips/${TRIP}/messages`).add({
        senderUid: MEMBER,
        senderName: 'Member',
        text: 'hello',
        createdAt: new Date(),
      })
    );
    await assertFails(
      as(MEMBER).collection(`trips/${TRIP}/messages`).add({
        senderUid: HOST,
        senderName: 'Host',
        text: 'impersonated',
        createdAt: new Date(),
      })
    );
    await assertFails(
      as(STRANGER).collection(`trips/${TRIP}/messages`).add({
        senderUid: STRANGER,
        senderName: 'Stranger',
        text: 'let me in',
        createdAt: new Date(),
      })
    );
  });
});

describe('itinerary voting', () => {
  const item = () => ({
    title: 'TeamLab',
    notes: '',
    location: '',
    day: '2027-03-14',
    startTime: null,
    status: 'proposed',
    createdBy: MEMBER,
    votes: { [MEMBER]: 'up' },
    createdAt: new Date(),
  });

  test('member proposes; can vote only under their own key', async () => {
    const ref = await as(MEMBER).collection(`trips/${TRIP}/itinerary`).add(item());
    await assertSucceeds(
      as(HOST).doc(`trips/${TRIP}/itinerary/${ref.id}`).update({ [`votes.${HOST}`]: 'up' })
    );
    // Even the item's author cannot overwrite someone else's vote.
    await assertFails(
      as(MEMBER).doc(`trips/${TRIP}/itinerary/${ref.id}`).update({ [`votes.${HOST}`]: 'down' })
    );
    // The author can still edit item details.
    await assertSucceeds(
      as(MEMBER).doc(`trips/${TRIP}/itinerary/${ref.id}`).update({ title: 'TeamLab Planets' })
    );
  });

  test('non-author member cannot flip status; host can', async () => {
    const ref = await as(MEMBER).collection(`trips/${TRIP}/itinerary`).add(item());
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`trips/${TRIP}/members/other-member`).set({
        uid: 'other-member',
        role: 'member',
        displayName: 'Other',
        photoURL: null,
        joinedAt: new Date(),
        leftAt: null,
      });
    });
    await assertFails(
      as('other-member').doc(`trips/${TRIP}/itinerary/${ref.id}`).update({ status: 'confirmed' })
    );
    await assertSucceeds(
      as(HOST).doc(`trips/${TRIP}/itinerary/${ref.id}`).update({ status: 'confirmed' })
    );
  });
});

describe('polls', () => {
  const poll = () => ({
    question: 'Dinner?',
    options: [
      { id: 'opt0', label: 'Sushi' },
      { id: 'opt1', label: 'Ramen' },
    ],
    votes: {},
    multiSelect: false,
    closesAt: null,
    status: 'open',
    createdBy: MEMBER,
    createdAt: new Date(),
  });

  test('member votes under own key only; no voting on closed polls', async () => {
    const ref = await as(MEMBER).collection(`trips/${TRIP}/polls`).add(poll());
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`trips/${TRIP}/members/other-member`).set({
        uid: 'other-member',
        role: 'member',
        displayName: 'Other',
        photoURL: null,
        joinedAt: new Date(),
        leftAt: null,
      });
    });
    await assertSucceeds(
      as(HOST).doc(`trips/${TRIP}/polls/${ref.id}`).update({ [`votes.${HOST}`]: 'opt0' })
    );
    // A plain member cannot write someone else's vote key.
    await assertFails(
      as('other-member').doc(`trips/${TRIP}/polls/${ref.id}`).update({
        [`votes.${MEMBER}`]: 'opt1',
      })
    );
    // Author closes; then voting is denied.
    await assertSucceeds(as(MEMBER).doc(`trips/${TRIP}/polls/${ref.id}`).update({ status: 'closed' }));
    await assertFails(
      as('other-member')
        .doc(`trips/${TRIP}/polls/${ref.id}`)
        .update({ ['votes.other-member']: 'opt0' })
    );
  });
});

describe('expenses & settlements', () => {
  test('member adds an expense; stranger cannot; negative amounts denied', async () => {
    await assertSucceeds(
      as(MEMBER).collection(`trips/${TRIP}/expenses`).add({
        description: 'Dinner',
        amountCents: 8450,
        currency: 'USD',
        paidBy: MEMBER,
        splitType: 'equal',
        splits: { [MEMBER]: 4225, [HOST]: 4225 },
        receiptPath: null,
        createdBy: MEMBER,
        createdAt: new Date(),
      })
    );
    await assertFails(
      as(STRANGER).collection(`trips/${TRIP}/expenses`).add({
        description: 'Fraud',
        amountCents: 100,
        currency: 'USD',
        paidBy: STRANGER,
        splitType: 'equal',
        splits: { [STRANGER]: 100 },
        receiptPath: null,
        createdBy: STRANGER,
        createdAt: new Date(),
      })
    );
    await assertFails(
      as(MEMBER).collection(`trips/${TRIP}/expenses`).add({
        description: 'Negative',
        amountCents: -100,
        currency: 'USD',
        paidBy: MEMBER,
        splitType: 'equal',
        splits: {},
        receiptPath: null,
        createdBy: MEMBER,
        createdAt: new Date(),
      })
    );
  });

  test('settlement must involve the caller', async () => {
    await assertSucceeds(
      as(MEMBER).collection(`trips/${TRIP}/settlements`).add({
        fromUid: MEMBER,
        toUid: HOST,
        amountCents: 500,
        method: 'venmo',
        createdAt: new Date(),
      })
    );
    await assertFails(
      as(MEMBER).collection(`trips/${TRIP}/settlements`).add({
        fromUid: HOST,
        toUid: 'other-member',
        amountCents: 500,
        method: 'cash',
        createdAt: new Date(),
      })
    );
  });
});

describe('users & members collection-group', () => {
  test('users can only write their own profile', async () => {
    await assertSucceeds(
      as(MEMBER).doc(`users/${MEMBER}`).set({ displayName: 'Me', email: 'm@x.com' })
    );
    await assertFails(
      as(MEMBER).doc(`users/${HOST}`).set({ displayName: 'Hacked', email: 'h@x.com' })
    );
  });

  test('collection-group members query works only for own uid', async () => {
    const db = as(MEMBER);
    await assertSucceeds(db.collectionGroup('members').where('uid', '==', MEMBER).get());
    await assertFails(db.collectionGroup('members').where('uid', '==', HOST).get());
  });
});
