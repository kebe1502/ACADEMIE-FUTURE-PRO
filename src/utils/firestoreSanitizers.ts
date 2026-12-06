import { serverTimestamp } from 'firebase/firestore';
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

export function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function sanitizeUrl(val: unknown, fallback = ''): { url: string; skippedDataUrl: boolean } {
  if (typeof val !== 'string') return { url: fallback, skippedDataUrl: false };
  const trimmed = val.trim();
  if (!trimmed) return { url: fallback, skippedDataUrl: false };
  if (trimmed.startsWith('data:')) {
    if (trimmed.length <= 2048) {
      return { url: trimmed, skippedDataUrl: false };
    }
    return { url: fallback, skippedDataUrl: true };
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    return { url: trimmed.slice(0, 2048), skippedDataUrl: false };
  }
  return { url: fallback, skippedDataUrl: false };
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

export function sanitizeClubConfigForCloud(info: ClubInfo): {
  doc: Record<string, unknown>;
  skippedDataUrl: boolean;
} {
  let skippedDataUrl = false;
  const pickUrl = (u: unknown, fb = '') => {
    const res = sanitizeUrl(u, fb);
    if (res.skippedDataUrl) skippedDataUrl = true;
    return res.url;
  };

  const rawBg = info.backgroundUrls || {};
  const backgroundUrls: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawBg)) {
    if (typeof v === 'string') {
      backgroundUrls[k] = pickUrl(v, '');
    }
  }

  const docData = stripUndefined({
    id: 'main',
    name: clampString(info.name, 120, 'ASC Dialloré'),
    academyName: info.academyName ? clampString(info.academyName, 160) : undefined,
    formerName: info.formerName ? clampString(info.formerName, 120) : undefined,
    shortName: clampString(info.shortName, 60, 'ASC Dialloré'),
    initials: clampString(info.initials, 16, 'ASCD'),
    logoUrl: pickUrl(info.logoUrl, '/icon.svg'),
    slogan: clampString(info.slogan, 240),
    founded: typeof info.founded === 'number' ? info.founded : 2019,
    history: clampString(info.history, 4000),
    city: clampString(info.city, 100, 'Mbacké & Touba'),
    department: clampString(info.department, 100),
    region: clampString(info.region, 100),
    country: clampString(info.country, 100),
    stadium: clampString(info.stadium, 160),
    capacity: clampString(info.capacity, 64),
    president: clampString(info.president, 120, 'El Hadji Ousseynou Fall'),
    presidentTitle: info.presidentTitle ? clampString(info.presidentTitle, 60) : undefined,
    presidentPhotoUrl: pickUrl(info.presidentPhotoUrl, ''),
    presidentWord: info.presidentWord ? clampString(info.presidentWord, 2000) : undefined,
    director: clampString(info.director, 120),
    currentStatus: clampString(info.currentStatus, 160),
    isHolidayPeriod: Boolean(info.isHolidayPeriod),
    currentTournament: clampString(info.currentTournament, 160),
    tournamentStatus: clampString(info.tournamentStatus, 160),
    coach: clampString(info.coach, 120, 'Coach Gagne'),
    coachRole: clampString(info.coachRole, 120),
    coachBio: clampString(info.coachBio, 1500),
    coachPhotoUrl: pickUrl(info.coachPhotoUrl, ''),
    captain: clampString(info.captain, 120),
    topScorer: clampString(info.topScorer, 120),
    colors: Array.isArray(info.colors)
      ? info.colors.filter((c): c is string => typeof c === 'string').slice(0, 10)
      : ['#DC2626', '#FFFFFF', '#F59E0B'],
    bannerBackgroundUrl: pickUrl(info.bannerBackgroundUrl, '/diallore-team-banner.jpg'),
    headerBackgroundUrl: pickUrl(info.headerBackgroundUrl, '/diallore-team-banner.jpg'),
    backgroundUrls,
    trophies: Array.isArray(info.trophies) ? info.trophies.slice(0, 30) : [],
    nextBigMatchInfo: info.nextBigMatchInfo || undefined,
    lastMatchInfo: info.lastMatchInfo || undefined,
    isPublic: true,
    updatedAt: serverTimestamp(),
  });

  return { doc: docData, skippedDataUrl };
}

export function sanitizePlayerForCloud(player: Player): {
  doc: Record<string, unknown>;
  skippedDataUrl: boolean;
} {
  const id = sanitizeId(player.id, 'p');
  const photo = sanitizeUrl(player.photoUrl, '/pape-modou-cisse.jpg');

  const docData = stripUndefined({
    id,
    name: clampString(player.name, 120, 'Joueur'),
    firstName: clampString(player.firstName, 80, ''),
    lastName: clampString(player.lastName, 80, ''),
    fullName: player.fullName ? clampString(player.fullName, 160) : undefined,
    number: typeof player.number === 'number' ? Math.max(0, Math.min(999, player.number)) : 1,
    position: clampString(player.position, 40, 'ATT'),
    positionDetail: clampString(player.positionDetail, 80, player.position || 'Joueur'),
    nationality: clampString(player.nationality, 80, 'Sénégal'),
    countryCode: clampString(player.countryCode, 12, 'SN'),
    flag: player.flag ? clampString(player.flag, 16) : undefined,
    age: typeof player.age === 'number' ? Math.max(5, Math.min(99, player.age)) : 18,
    birthDate: clampString(player.birthDate, 40, ''),
    height: clampString(player.height, 32, '1.78 m'),
    weight: clampString(player.weight, 32, '70 kg'),
    preferredFoot: clampString(player.preferredFoot, 32, 'Droit'),
    marketValue: clampString(player.marketValue, 48, '-'),
    contractUntil: clampString(player.contractUntil, 32, '2026'),
    joinedYear: typeof player.joinedYear === 'number' ? player.joinedYear : 2024,
    photoUrl: photo.url,
    appearances: typeof player.appearances === 'number' ? player.appearances : 0,
    minutesPlayed: typeof player.minutesPlayed === 'number' ? player.minutesPlayed : 0,
    goals: typeof player.goals === 'number' ? player.goals : 0,
    assists: typeof player.assists === 'number' ? player.assists : 0,
    cleanSheets: typeof player.cleanSheets === 'number' ? player.cleanSheets : undefined,
    passAccuracy: typeof player.passAccuracy === 'number' ? player.passAccuracy : 75,
    tacklesPerGame: typeof player.tacklesPerGame === 'number' ? player.tacklesPerGame : 1,
    yellowCards: typeof player.yellowCards === 'number' ? player.yellowCards : 0,
    redCards: typeof player.redCards === 'number' ? player.redCards : 0,
    attributes: player.attributes || {
      pace: 80,
      shooting: 75,
      passing: 75,
      dribbling: 78,
      defending: 60,
      physical: 75,
    },
    bio: clampString(player.bio, 2000, ''),
    previousClubs: Array.isArray(player.previousClubs)
      ? player.previousClubs.filter((s): s is string => typeof s === 'string').slice(0, 20)
      : [],
    honors: Array.isArray(player.honors)
      ? player.honors.filter((s): s is string => typeof s === 'string').slice(0, 20)
      : [],
    trophies: Array.isArray(player.trophies)
      ? player.trophies.filter((s): s is string => typeof s === 'string').slice(0, 20)
      : undefined,
    isCaptain: typeof player.isCaptain === 'boolean' ? player.isCaptain : undefined,
    isTopScorer: typeof player.isTopScorer === 'boolean' ? player.isTopScorer : undefined,
    status: player.status ? clampString(player.status, 64) : undefined,
    stats: player.stats || undefined,
    isPublic: true,
    updatedAt: serverTimestamp(),
  });

  return { doc: docData, skippedDataUrl: photo.skippedDataUrl };
}

export function sanitizeMatchForCloud(match: Match): Record<string, unknown> {
  const id = sanitizeId(match.id, 'm');
  const oppLogo = sanitizeUrl(match.opponentLogo, '/icon.svg');
  const status =
    match.status === 'upcoming' || match.status === 'live' || match.status === 'finished'
      ? match.status
      : 'upcoming';

  return stripUndefined({
    id,
    competition: clampString(match.competition, 140, 'Championnat ONGAM'),
    competitionBadge: match.competitionBadge ? clampString(match.competitionBadge, 64) : undefined,
    round: clampString(match.round, 80, 'Journée'),
    date: clampString(match.date, 64, 'À définir'),
    time: clampString(match.time, 32, '16H00'),
    timestamp: typeof match.timestamp === 'number' ? match.timestamp : Date.now(),
    isHome: Boolean(match.isHome),
    opponent: clampString(match.opponent, 120, 'Adversaire'),
    opponentShort: clampString(match.opponentShort, 48, match.opponent?.slice(0, 12) || 'ADV'),
    opponentLogo: oppLogo.url || (match.opponentLogo?.length <= 16 ? match.opponentLogo : '/icon.svg'),
    venue: clampString(match.venue, 160, 'Teriann École Ndiagalak'),
    status,
    liveMinute: typeof match.liveMinute === 'number' ? match.liveMinute : undefined,
    homeScore: typeof match.homeScore === 'number' ? match.homeScore : undefined,
    awayScore: typeof match.awayScore === 'number' ? match.awayScore : undefined,
    homeTeamName: clampString(match.homeTeamName, 120, 'ASC Dialloré'),
    awayTeamName: clampString(match.awayTeamName, 120, match.opponent || 'Adversaire'),
    attendance: match.attendance ? clampString(match.attendance, 64) : undefined,
    referee: match.referee ? clampString(match.referee, 120) : undefined,
    ticketPriceFrom: typeof match.ticketPriceFrom === 'number' ? match.ticketPriceFrom : undefined,
    ticketsAvailable: typeof match.ticketsAvailable === 'boolean' ? match.ticketsAvailable : undefined,
    isForfeit: typeof match.isForfeit === 'boolean' ? match.isForfeit : undefined,
    forfeitWinner:
      match.forfeitWinner === 'home' || match.forfeitWinner === 'away'
        ? match.forfeitWinner
        : undefined,
    forfeitReason: match.forfeitReason ? clampString(match.forfeitReason, 500) : undefined,
    forfeitNote: match.forfeitNote ? clampString(match.forfeitNote, 500) : undefined,
    stats: match.stats || undefined,
    events: Array.isArray(match.events) ? match.events.slice(0, 60) : undefined,
    lineupHome: Array.isArray(match.lineupHome) ? match.lineupHome.slice(0, 25) : undefined,
    lineupAway: Array.isArray(match.lineupAway) ? match.lineupAway.slice(0, 25) : undefined,
    formationHome: match.formationHome ? clampString(match.formationHome, 32) : undefined,
    formationAway: match.formationAway ? clampString(match.formationAway, 32) : undefined,
    isPublic: true,
    updatedAt: serverTimestamp(),
  });
}

const VALID_MEMBER_TIERS = new Set([
  'Supporter',
  'Adhérent',
  'Gold VIP',
  'Membre d’Honneur',
  'Socio',
]);

const VALID_MEMBER_STATUSES = new Set(['Actif', 'En attente', 'Suspendu']);

export function sanitizeMemberForCloud(member: ClubMember): {
  publicDoc: Record<string, unknown>;
  privateDoc: Record<string, unknown>;
  skippedDataUrl: boolean;
} {
  const id = sanitizeId(member.id, 'mem');
  const avatar = sanitizeUrl(
    member.avatarUrl,
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80'
  );
  const tier = VALID_MEMBER_TIERS.has(member.tier) ? member.tier : 'Adhérent';
  const status = VALID_MEMBER_STATUSES.has(member.status) ? member.status : 'Actif';

  const publicDoc = {
    id,
    fullName: clampString(member.fullName, 120, 'Membre'),
    membershipNumber: clampString(member.membershipNumber, 48, `DIA-${id.slice(-6)}`),
    tier,
    joinedDate: clampString(member.joinedDate, 48, new Date().toLocaleDateString('fr-FR')),
    city: clampString(member.city, 100, 'Touba & Mbacké'),
    avatarUrl: avatar.url,
    status,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  const privateDoc = stripUndefined({
    memberId: id,
    email: member.email ? clampString(member.email, 160) : undefined,
    phone: member.phone ? clampString(member.phone, 48) : undefined,
    notes: member.notes ? clampString(member.notes, 1000) : undefined,
    updatedAt: serverTimestamp(),
  });

  return { publicDoc, privateDoc, skippedDataUrl: avatar.skippedDataUrl };
}

const VALID_STAFF_CATEGORIES = new Set(['president', 'technical', 'medical', 'administration']);
const VALID_STAFF_STATUSES = new Set(['Actif', 'En mission', 'Honoraire']);

export function sanitizeStaffForCloud(staff: StaffMember): {
  publicDoc: Record<string, unknown>;
  privateDoc: Record<string, unknown>;
  skippedDataUrl: boolean;
} {
  const id = sanitizeId(staff.id, 'staff');
  const photo = sanitizeUrl(
    staff.photoUrl,
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80'
  );
  const category = VALID_STAFF_CATEGORIES.has(staff.category) ? staff.category : 'technical';
  const status = staff.status && VALID_STAFF_STATUSES.has(staff.status) ? staff.status : undefined;

  const publicDoc = stripUndefined({
    id,
    name: clampString(staff.name, 120, 'Membre du Staff'),
    title: clampString(staff.title, 140, 'Staff'),
    role: clampString(staff.role, 140, 'Encadrement'),
    category,
    photoUrl: photo.url,
    bio: staff.bio ? clampString(staff.bio, 1500) : undefined,
    order: typeof staff.order === 'number' ? Math.max(0, Math.min(999, staff.order)) : 1,
    diploma: staff.diploma ? clampString(staff.diploma, 160) : undefined,
    nationality: staff.nationality ? clampString(staff.nationality, 80) : undefined,
    flag: staff.flag ? clampString(staff.flag, 16) : undefined,
    status,
    joinedDate: staff.joinedDate ? clampString(staff.joinedDate, 48) : undefined,
    isPublic: true,
    updatedAt: serverTimestamp(),
  });

  const privateDoc = stripUndefined({
    staffId: id,
    phone: staff.phone ? clampString(staff.phone, 48) : undefined,
    email: staff.email ? clampString(staff.email, 160) : undefined,
    updatedAt: serverTimestamp(),
  });

  return { publicDoc, privateDoc, skippedDataUrl: photo.skippedDataUrl };
}

const VALID_GALLERY_CATEGORIES = new Set(['joueurs', 'staff', 'equipe', 'matchs', 'evenements']);

export function sanitizeGalleryItemForCloud(item: GalleryPhoto): {
  doc: Record<string, unknown>;
  skippedDataUrl: boolean;
} {
  const id = sanitizeId(item.id, 'gal');
  const img = sanitizeUrl(item.imageUrl, '/diallore-team-banner.jpg');
  const vid = item.videoUrl ? sanitizeUrl(item.videoUrl, '') : { url: '', skippedDataUrl: false };
  const category = VALID_GALLERY_CATEGORIES.has(item.category) ? item.category : 'matchs';

  const docData = stripUndefined({
    id,
    title: clampString(item.title, 160, 'Média du club'),
    category,
    imageUrl: img.url,
    date: clampString(item.date, 64, new Date().toLocaleDateString('fr-FR')),
    description: item.description ? clampString(item.description, 1000) : undefined,
    photographer: item.photographer ? clampString(item.photographer, 120) : undefined,
    mediaType: item.mediaType === 'video' ? 'video' : 'photo',
    videoUrl: vid.url || undefined,
    duration: item.duration ? clampString(item.duration, 24) : undefined,
    isPublic: true,
    updatedAt: serverTimestamp(),
  });

  return { doc: docData, skippedDataUrl: img.skippedDataUrl || vid.skippedDataUrl };
}

export function sanitizeStandingsRowForCloud(row: StandingsRow): Record<string, unknown> {
  const id = sanitizeId(row.id, 'st');
  const logo = row.logoUrl ? sanitizeUrl(row.logoUrl, '') : { url: '', skippedDataUrl: false };

  return stripUndefined({
    id,
    position: Math.max(1, Math.min(100, Number(row.position) || 1)),
    teamName: clampString(row.teamName, 120, 'Équipe'),
    logoUrl: logo.url || undefined,
    played: Math.max(0, Math.min(200, Number(row.played) || 0)),
    won: Math.max(0, Math.min(200, Number(row.won) || 0)),
    drawn: Math.max(0, Math.min(200, Number(row.drawn) || 0)),
    lost: Math.max(0, Math.min(200, Number(row.lost) || 0)),
    goalsFor: Math.max(0, Math.min(1000, Number(row.goalsFor) || 0)),
    goalsAgainst: Math.max(0, Math.min(1000, Number(row.goalsAgainst) || 0)),
    goalDifference: Number(row.goalDifference) || 0,
    points: Math.max(0, Math.min(600, Number(row.points) || 0)),
    competition: clampString(row.competition, 160, 'Championnat ONGAM Cadets 2026'),
    isOurClub: typeof row.isOurClub === 'boolean' ? row.isOurClub : undefined,
    form: Array.isArray(row.form)
      ? row.form.filter((f): f is 'V' | 'N' | 'D' => f === 'V' || f === 'N' || f === 'D').slice(0, 10)
      : undefined,
    notes: row.notes ? clampString(row.notes, 240) : undefined,
    isPublic: true,
    updatedAt: serverTimestamp(),
  });
}

const VALID_TACTIC_STYLES = new Set([
  'offensif',
  'equilibre',
  'defensif',
  'possession',
  'contre-attaque',
]);

export function sanitizeFormationForCloud(formation: TacticalFormation): Record<string, unknown> {
  const id = sanitizeId(formation.id, 'tac');
  const style = VALID_TACTIC_STYLES.has(formation.style) ? formation.style : 'equilibre';

  return stripUndefined({
    id,
    name: clampString(formation.name, 120, 'Formation'),
    system: clampString(formation.system, 24, '4-3-3'),
    style,
    description: clampString(formation.description, 1200, ''),
    isDefault: typeof formation.isDefault === 'boolean' ? formation.isDefault : undefined,
    coachNotes: formation.coachNotes ? clampString(formation.coachNotes, 1000) : undefined,
    keyPrinciples: Array.isArray(formation.keyPrinciples)
      ? formation.keyPrinciples.filter((p): p is string => typeof p === 'string').slice(0, 15)
      : [],
    starters: Array.isArray(formation.starters) ? formation.starters.slice(0, 15) : [],
    isPublic: true,
    updatedAt: serverTimestamp(),
  });
}

export function sanitizePlayerCVForCloud(cv: PlayerCV): Record<string, unknown> {
  const playerId = sanitizeId(cv.playerId, 'p');

  return stripUndefined({
    playerId,
    generatedAt: clampString(cv.generatedAt, 64, new Date().toISOString()),
    lastModifiedAt: cv.lastModifiedAt ? clampString(cv.lastModifiedAt, 64) : undefined,
    lastModifiedBy: cv.lastModifiedBy ? clampString(cv.lastModifiedBy, 120) : undefined,
    isCustomized: Boolean(cv.isCustomized),
    title: clampString(cv.title, 160, 'Curriculum Vitae Sportif Officiel'),
    summary: clampString(cv.summary, 2000, ''),
    dominantFoot: clampString(cv.dominantFoot, 32, 'Droit'),
    secondaryPositions: Array.isArray(cv.secondaryPositions)
      ? cv.secondaryPositions.filter((s): s is string => typeof s === 'string').slice(0, 10)
      : undefined,
    careerHistory: Array.isArray(cv.careerHistory) ? cv.careerHistory.slice(0, 20) : undefined,
    strengths: Array.isArray(cv.strengths)
      ? cv.strengths.filter((s): s is string => typeof s === 'string').slice(0, 15)
      : undefined,
    areasOfImprovement: Array.isArray(cv.areasOfImprovement)
      ? cv.areasOfImprovement.filter((s): s is string => typeof s === 'string').slice(0, 15)
      : undefined,
    physicalMetrics: cv.physicalMetrics || undefined,
    coachEvaluation: cv.coachEvaluation || undefined,
    educationAndLanguages: cv.educationAndLanguages || undefined,
    keyDistinctions: Array.isArray(cv.keyDistinctions)
      ? cv.keyDistinctions.filter((s): s is string => typeof s === 'string').slice(0, 15)
      : undefined,
    contactReferent: cv.contactReferent || undefined,
    isPublic: true,
    updatedAt: serverTimestamp(),
  });
}
