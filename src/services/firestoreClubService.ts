import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError } from '../firebase';
import { OperationType } from '../utils/firestoreError';
import {
  ClubInfo,
  ClubMember,
  GalleryPhoto,
  Match,
  Player,
  PlayerCV,
  StaffMember,
  StandingsRow,
  TacticalFormation,
} from '../types';
import {
  sanitizeClubConfigForCloud,
  sanitizeFormationForCloud,
  sanitizeGalleryItemForCloud,
  sanitizeId,
  sanitizeMatchForCloud,
  sanitizeMemberForCloud,
  sanitizePlayerCVForCloud,
  sanitizePlayerForCloud,
  sanitizeStaffForCloud,
  sanitizeStandingsRowForCloud,
} from '../utils/firestoreSanitizers';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'seydinaousmanekebe@gmail.com';

export interface DeletedDefaultRecord {
  id: string;
  collectionName:
    | 'players'
    | 'matches'
    | 'members'
    | 'staff'
    | 'gallery'
    | 'standings'
    | 'tactical_formations';
}

export interface CloudClubSnapshot {
  clubConfig: Partial<ClubInfo> | null;
  players: Player[];
  matches: Match[];
  members: ClubMember[];
  staff: StaffMember[];
  gallery: GalleryPhoto[];
  standings: StandingsRow[];
  tacticalFormations: TacticalFormation[];
  playerCvs: Record<string, PlayerCV>;
  deletedDefaults: DeletedDefaultRecord[];
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  addedBy?: string;
}

function stripCloudMeta<T extends Record<string, unknown>>(raw: T): Omit<T, 'isPublic' | 'updatedAt'> {
  const { isPublic: _p, updatedAt: _u, ...rest } = raw;
  return rest as Omit<T, 'isPublic' | 'updatedAt'>;
}

export async function checkIsFirebaseAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    // Non-admin users will get permission denied if not owner or admin,
    // wait: rules allow get if request.auth.uid == userId! So exists check is safe.
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllPublicClubData(): Promise<CloudClubSnapshot> {
  const fetchPublicList = async <T>(colName: string, maxRows = 50): Promise<T[]> => {
    try {
      const q = query(
        collection(db, colName),
        where('isPublic', '==', true),
        limit(maxRows)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => stripCloudMeta(d.data() as Record<string, unknown>) as T);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  let clubConfig: Partial<ClubInfo> | null = null;
  try {
    const configSnap = await getDoc(doc(db, 'club_config', 'main'));
    if (configSnap.exists()) {
      clubConfig = stripCloudMeta(configSnap.data() as Record<string, unknown>) as Partial<ClubInfo>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'club_config/main');
  }

  const [
    players,
    matches,
    members,
    staff,
    gallery,
    standings,
    tacticalFormations,
    playerCvsList,
    deletedDefaults,
  ] = await Promise.all([
    fetchPublicList<Player>('players', 60),
    fetchPublicList<Match>('matches', 50),
    fetchPublicList<ClubMember>('members', 100),
    fetchPublicList<StaffMember>('staff', 50),
    fetchPublicList<GalleryPhoto>('gallery', 80),
    fetchPublicList<StandingsRow>('standings', 40),
    fetchPublicList<TacticalFormation>('tactical_formations', 25),
    fetchPublicList<PlayerCV>('player_cvs', 60),
    fetchPublicList<DeletedDefaultRecord>('deleted_defaults', 100),
  ]);

  const playerCvs: Record<string, PlayerCV> = {};
  for (const cv of playerCvsList) {
    if (cv?.playerId) {
      playerCvs[cv.playerId] = cv;
    }
  }

  return {
    clubConfig,
    players,
    matches,
    members,
    staff,
    gallery,
    standings,
    tacticalFormations,
    playerCvs,
    deletedDefaults,
  };
}

export async function fetchAdminPrivateContacts(
  memberIds: string[],
  staffIds: string[]
): Promise<{
  memberContacts: Record<string, { email?: string; phone?: string; notes?: string }>;
  staffContacts: Record<string, { email?: string; phone?: string }>;
}> {
  const memberContacts: Record<string, { email?: string; phone?: string; notes?: string }> = {};
  const staffContacts: Record<string, { email?: string; phone?: string }> = {};

  await Promise.all([
    ...memberIds.slice(0, 100).map(async (id) => {
      const safeId = sanitizeId(id, 'mem');
      const path = `members/${safeId}/private/contact`;
      try {
        const snap = await getDoc(doc(db, 'members', safeId, 'private', 'contact'));
        if (snap.exists()) {
          const data = snap.data();
          memberContacts[safeId] = {
            email: typeof data.email === 'string' ? data.email : undefined,
            phone: typeof data.phone === 'string' ? data.phone : undefined,
            notes: typeof data.notes === 'string' ? data.notes : undefined,
          };
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }),
    ...staffIds.slice(0, 50).map(async (id) => {
      const safeId = sanitizeId(id, 'staff');
      const path = `staff/${safeId}/private/contact`;
      try {
        const snap = await getDoc(doc(db, 'staff', safeId, 'private', 'contact'));
        if (snap.exists()) {
          const data = snap.data();
          staffContacts[safeId] = {
            email: typeof data.email === 'string' ? data.email : undefined,
            phone: typeof data.phone === 'string' ? data.phone : undefined,
          };
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }),
  ]);

  return { memberContacts, staffContacts };
}

export async function saveClubConfigToCloud(info: ClubInfo): Promise<{ skippedDataUrl: boolean }> {
  const { doc: payload, skippedDataUrl } = sanitizeClubConfigForCloud(info);
  const path = 'club_config/main';
  try {
    await setDoc(doc(db, 'club_config', 'main'), payload);
    return { skippedDataUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteClubConfigFromCloud(): Promise<void> {
  const path = 'club_config/main';
  try {
    await deleteDoc(doc(db, 'club_config', 'main'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePlayerToCloud(player: Player): Promise<{ skippedDataUrl: boolean }> {
  const { doc: payload, skippedDataUrl } = sanitizePlayerForCloud(player);
  const id = String(payload.id);
  const path = `players/${id}`;
  try {
    await setDoc(doc(db, 'players', id), payload);
    await deleteDoc(doc(db, 'deleted_defaults', `players-${id}`)).catch(() => undefined);
    return { skippedDataUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePlayerFromCloud(playerId: string, isBuiltInDefault: boolean): Promise<void> {
  const safeId = sanitizeId(playerId, 'p');
  const path = `players/${safeId}`;
  try {
    await deleteDoc(doc(db, 'players', safeId));
    if (isBuiltInDefault) {
      const markerId = `players-${safeId}`;
      await setDoc(doc(db, 'deleted_defaults', markerId), {
        id: markerId,
        collectionName: 'players',
        isPublic: true,
        deletedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMatchToCloud(match: Match): Promise<void> {
  const payload = sanitizeMatchForCloud(match);
  const id = String(payload.id);
  const path = `matches/${id}`;
  try {
    await setDoc(doc(db, 'matches', id), payload);
    await deleteDoc(doc(db, 'deleted_defaults', `matches-${id}`)).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMatchFromCloud(matchId: string, isBuiltInDefault: boolean): Promise<void> {
  const safeId = sanitizeId(matchId, 'm');
  const path = `matches/${safeId}`;
  try {
    await deleteDoc(doc(db, 'matches', safeId));
    if (isBuiltInDefault) {
      const markerId = `matches-${safeId}`;
      await setDoc(doc(db, 'deleted_defaults', markerId), {
        id: markerId,
        collectionName: 'matches',
        isPublic: true,
        deletedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMemberToCloud(member: ClubMember): Promise<{ skippedDataUrl: boolean }> {
  const { publicDoc, privateDoc, skippedDataUrl } = sanitizeMemberForCloud(member);
  const id = String(publicDoc.id);
  const path = `members/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'members', id), publicDoc);
    batch.set(doc(db, 'members', id, 'private', 'contact'), privateDoc);
    await batch.commit();
    await deleteDoc(doc(db, 'deleted_defaults', `members-${id}`)).catch(() => undefined);
    return { skippedDataUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMemberFromCloud(memberId: string, isBuiltInDefault: boolean): Promise<void> {
  const safeId = sanitizeId(memberId, 'mem');
  const path = `members/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'members', safeId, 'private', 'contact'));
    batch.delete(doc(db, 'members', safeId));
    if (isBuiltInDefault) {
      const markerId = `members-${safeId}`;
      batch.set(doc(db, 'deleted_defaults', markerId), {
        id: markerId,
        collectionName: 'members',
        isPublic: true,
        deletedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStaffToCloud(staff: StaffMember): Promise<{ skippedDataUrl: boolean }> {
  const { publicDoc, privateDoc, skippedDataUrl } = sanitizeStaffForCloud(staff);
  const id = String(publicDoc.id);
  const path = `staff/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'staff', id), publicDoc);
    batch.set(doc(db, 'staff', id, 'private', 'contact'), privateDoc);
    await batch.commit();
    await deleteDoc(doc(db, 'deleted_defaults', `staff-${id}`)).catch(() => undefined);
    return { skippedDataUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStaffFromCloud(staffId: string, isBuiltInDefault: boolean): Promise<void> {
  const safeId = sanitizeId(staffId, 'staff');
  const path = `staff/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'staff', safeId, 'private', 'contact'));
    batch.delete(doc(db, 'staff', safeId));
    if (isBuiltInDefault) {
      const markerId = `staff-${safeId}`;
      batch.set(doc(db, 'deleted_defaults', markerId), {
        id: markerId,
        collectionName: 'staff',
        isPublic: true,
        deletedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveGalleryItemToCloud(item: GalleryPhoto): Promise<{ skippedDataUrl: boolean }> {
  const { doc: payload, skippedDataUrl } = sanitizeGalleryItemForCloud(item);
  const id = String(payload.id);
  const path = `gallery/${id}`;
  try {
    await setDoc(doc(db, 'gallery', id), payload);
    await deleteDoc(doc(db, 'deleted_defaults', `gallery-${id}`)).catch(() => undefined);
    return { skippedDataUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteGalleryItemFromCloud(photoId: string, isBuiltInDefault: boolean): Promise<void> {
  const safeId = sanitizeId(photoId, 'gal');
  const path = `gallery/${safeId}`;
  try {
    await deleteDoc(doc(db, 'gallery', safeId));
    if (isBuiltInDefault) {
      const markerId = `gallery-${safeId}`;
      await setDoc(doc(db, 'deleted_defaults', markerId), {
        id: markerId,
        collectionName: 'gallery',
        isPublic: true,
        deletedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStandingsRowToCloud(row: StandingsRow): Promise<void> {
  const payload = sanitizeStandingsRowForCloud(row);
  const id = String(payload.id);
  const path = `standings/${id}`;
  try {
    await setDoc(doc(db, 'standings', id), payload);
    await deleteDoc(doc(db, 'deleted_defaults', `standings-${id}`)).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStandingsOrderToCloud(rows: StandingsRow[]): Promise<void> {
  const path = 'standings';
  try {
    const batch = writeBatch(db);
    for (const row of rows.slice(0, 40)) {
      const payload = sanitizeStandingsRowForCloud(row);
      batch.set(doc(db, 'standings', String(payload.id)), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStandingsRowFromCloud(rowId: string, isBuiltInDefault: boolean): Promise<void> {
  const safeId = sanitizeId(rowId, 'st');
  const path = `standings/${safeId}`;
  try {
    await deleteDoc(doc(db, 'standings', safeId));
    if (isBuiltInDefault) {
      const markerId = `standings-${safeId}`;
      await setDoc(doc(db, 'deleted_defaults', markerId), {
        id: markerId,
        collectionName: 'standings',
        isPublic: true,
        deletedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTacticalFormationToCloud(formation: TacticalFormation): Promise<void> {
  const payload = sanitizeFormationForCloud(formation);
  const id = String(payload.id);
  const path = `tactical_formations/${id}`;
  try {
    await setDoc(doc(db, 'tactical_formations', id), payload);
    await deleteDoc(doc(db, 'deleted_defaults', `tactical_formations-${id}`)).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAllTacticalFormationsToCloud(formations: TacticalFormation[]): Promise<void> {
  const path = 'tactical_formations';
  try {
    const batch = writeBatch(db);
    for (const f of formations.slice(0, 25)) {
      const payload = sanitizeFormationForCloud(f);
      batch.set(doc(db, 'tactical_formations', String(payload.id)), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTacticalFormationFromCloud(
  formationId: string,
  isBuiltInDefault: boolean
): Promise<void> {
  const safeId = sanitizeId(formationId, 'tac');
  const path = `tactical_formations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'tactical_formations', safeId));
    if (isBuiltInDefault) {
      const markerId = `tactical_formations-${safeId}`;
      await setDoc(doc(db, 'deleted_defaults', markerId), {
        id: markerId,
        collectionName: 'tactical_formations',
        isPublic: true,
        deletedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePlayerCVToCloud(cv: PlayerCV): Promise<void> {
  const payload = sanitizePlayerCVForCloud(cv);
  const playerId = String(payload.playerId);
  const path = `player_cvs/${playerId}`;
  try {
    await setDoc(doc(db, 'player_cvs', playerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePlayerCVFromCloud(playerId: string): Promise<void> {
  const safeId = sanitizeId(playerId, 'p');
  const path = `player_cvs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'player_cvs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminsList(): Promise<AdminUserRecord[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(
      query(collection(db, 'admins'), where('uid', '!=', ''), limit(25))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        addedBy: typeof data.addedBy === 'string' ? data.addedBy : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminUserToCloud(
  uid: string,
  email: string,
  addedByUid: string
): Promise<void> {
  const safeUid = sanitizeId(uid, 'uid');
  const path = `admins/${safeUid}`;
  try {
    await setDoc(doc(db, 'admins', safeUid), {
      uid: safeUid,
      email: email.trim().slice(0, 160),
      addedBy: addedByUid.slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAdminUserFromCloud(uid: string): Promise<void> {
  const safeUid = sanitizeId(uid, 'uid');
  const path = `admins/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'admins', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
