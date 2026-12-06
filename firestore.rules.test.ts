/**
 * Phase 0 TDD Specification Tests for Firestore Security Rules.
 * Covers the Dirty Dozen attack vectors against @firebase/rules-unit-testing when running emulator tests.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  actor: 'anonymous' | 'unverified_spoof' | 'non_admin_user' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Anonymous client tries to create a player document',
    actor: 'anonymous',
    operation: 'create',
    path: 'players/p-evil',
    payload: { id: 'p-evil', name: 'Evil', isPublic: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Unverified token spoofing admin email tries to update club_config',
    actor: 'unverified_spoof',
    operation: 'update',
    path: 'club_config/main',
    payload: { name: 'Hacked FC' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Non-admin user tries to read private member contact PII',
    actor: 'non_admin_user',
    operation: 'get',
    path: 'members/mem-dia-001/private/contact',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Anonymous client tries to read private staff contact PII',
    actor: 'anonymous',
    operation: 'get',
    path: 'staff/staff-pres-1/private/contact',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Admin sends ghost shadow field on player create',
    actor: 'admin',
    operation: 'create',
    path: 'players/p-shadow',
    payload: { id: 'p-shadow', name: 'Test', ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Admin attempts oversized photoUrl (> 2048 bytes)',
    actor: 'admin',
    operation: 'create',
    path: 'players/p-bigimg',
    payload: { id: 'p-bigimg', photoUrl: 'a'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Admin uses invalid path characters in document ID',
    actor: 'admin',
    operation: 'create',
    path: 'players/invalid$id!bad',
    payload: { id: 'invalid$id!bad', name: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Client issues unfiltered list query on players without isPublic == true',
    actor: 'anonymous',
    operation: 'list',
    path: 'players',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Admin attempts to forge updatedAt timestamp instead of serverTimestamp',
    actor: 'admin',
    operation: 'update',
    path: 'matches/m-ongam-1',
    payload: { updatedAt: '1970-01-01T00:00:00.000Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Admin attempts to mutate immutable id field on player update',
    actor: 'admin',
    operation: 'update',
    path: 'players/p1',
    payload: { id: 'p2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Admin attempts to create orphaned private contact without existing parent member',
    actor: 'admin',
    operation: 'create',
    path: 'members/nonexistent-member/private/contact',
    payload: { memberId: 'nonexistent-member', email: 'a@b.sn' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Non-admin user attempts privilege escalation by adding own UID to admins',
    actor: 'non_admin_user',
    operation: 'create',
    path: 'admins/attacker-uid',
    payload: { uid: 'attacker-uid', email: 'attacker@example.com' },
    expected: 'PERMISSION_DENIED',
  },
];
