import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../firebase';
import {
  checkIsFirebaseAdmin,
  deleteClubConfigFromCloud,
  deleteGalleryItemFromCloud,
  deleteMatchFromCloud,
  deleteMemberFromCloud,
  deletePlayerCVFromCloud,
  deletePlayerFromCloud,
  deleteStaffFromCloud,
  deleteStandingsRowFromCloud,
  deleteTacticalFormationFromCloud,
  fetchAdminPrivateContacts,
  fetchAllPublicClubData,
  saveAllTacticalFormationsToCloud,
  saveClubConfigToCloud,
  saveGalleryItemToCloud,
  saveMatchToCloud,
  saveMemberToCloud,
  savePlayerCVToCloud,
  savePlayerToCloud,
  saveStaffToCloud,
  saveStandingsOrderToCloud,
  saveStandingsRowToCloud,
  saveTacticalFormationToCloud,
} from '../services/firestoreClubService';
import {
  Language,
  ThemeAccent,
  NavTab,
  CartItem,
  Product,
  MemberProfile,
  NotificationSettings,
  CloudSyncState,
  SocialShareData,
  Ticket,
  Player,
  Match,
  ClubInfo,
  ClubMember,
  StaffMember,
  GalleryPhoto,
  PlayerCV,
  StandingsRow,
  TacticalFormation,
} from '../types';
import { generateDefaultPlayerCV } from '../utils/playerCvGenerator';
import { translations } from '../data/translations';
import {
  CLUB_INFO,
  MATCHES_DATA,
  INITIAL_ROSTER_TEMPLATES,
  STAFF_DATA,
  MEMBERS_DATA,
  GALLERY_DATA,
} from '../data/clubData';
import {
  INITIAL_STANDINGS_DATA,
  INITIAL_TACTICAL_FORMATIONS,
} from '../data/tacticsAndStandingsData';

interface Toast {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'alert' | 'goal';
}

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  darkMode: boolean;
  toggleDarkMode: () => void;
  themeAccent: ThemeAccent;
  setThemeAccent: (accent: ThemeAccent) => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  
  // Navigation & Modals
  selectedMatchId: string | null;
  setSelectedMatchId: (id: string | null) => void;
  ticketingMatchId: string | null;
  setTicketingMatchId: (id: string | null) => void;
  selectedPlayerId: string | null;
  setSelectedPlayerId: (id: string | null) => void;
  selectedNewsId: string | null;
  setSelectedNewsId: (id: string | null) => void;
  
  // Cart
  cart: CartItem[];
  addToCart: (product: Product, size: string, quantity?: number, customName?: string, customNumber?: number, patchBadge?: boolean) => void;
  updateCartQuantity: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
  isCartDrawerOpen: boolean;
  setIsCartDrawerOpen: (open: boolean) => void;

  // Member & 2FA
  member: MemberProfile;
  isLoggedIn: boolean;
  loginMember: () => void;
  logoutMember: () => void;
  is2FAModalOpen: boolean;
  setIs2FAModalOpen: (open: boolean) => void;
  verify2FACode: (code: string) => boolean;
  toggle2FAEnabled: (enabled: boolean) => void;
  trigger2FAVerification: (onSuccess: () => void) => void;

  // Push Notifications
  notifications: NotificationSettings;
  updateNotificationSettings: (settings: Partial<NotificationSettings>) => void;
  isNotifModalOpen: boolean;
  setIsNotifModalOpen: (open: boolean) => void;
  sendTestNotification: () => void;

  // Social Share
  isShareModalOpen: boolean;
  setIsShareModalOpen: (open: boolean) => void;
  shareData: SocialShareData;
  triggerShare: (data: SocialShareData) => void;

  // Cloud & Offline
  isOnline: boolean;
  cloudSync: CloudSyncState;
  triggerCloudSync: () => Promise<void>;

  // Tickets
  purchasedTickets: Ticket[];
  addPurchasedTicket: (ticket: Ticket) => void;

  // Toasts
  toasts: Toast[];
  showToast: (title: string, message: string, type?: 'info' | 'success' | 'alert' | 'goal') => void;
  removeToast: (id: string) => void;

  // Admin & Data Management (Firebase Google Auth)
  isAdminLoggedIn: boolean;
  authReady: boolean;
  isAdminChecking: boolean;
  firebaseUser: User | null;
  adminAuthError: string | null;
  loginAdminWithGoogle: () => Promise<boolean>;
  logoutAdmin: () => Promise<void>;
  isAdminLoginModalOpen: boolean;
  setIsAdminLoginModalOpen: (open: boolean) => void;

  // Dynamic Editable Data
  clubInfo: ClubInfo;
  updateClubInfo: (info: Partial<ClubInfo>) => void;
  resetClubInfo: () => void;

  players: Player[];
  addPlayer: (player: Player) => void;
  updatePlayer: (id: string, updated: Partial<Player>) => void;
  deletePlayer: (id: string) => void;
  clearAllPlayers: () => void;
  restoreTemplatePlayers: () => void;

  matches: Match[];
  updateMatch: (id: string, updated: Partial<Match>) => void;
  addMatch: (match: Match) => void;
  deleteMatch: (id: string) => void;

  // Club Members Directory & Admin Management
  members: ClubMember[];
  addMember: (member: ClubMember) => void;
  addMultipleMembers: (newMembers: ClubMember[]) => void;
  updateMember: (id: string, updated: Partial<ClubMember>) => void;
  deleteMember: (id: string) => void;
  deleteMultipleMembers: (ids: string[]) => void;

  // Club Staff & President Management
  staff: StaffMember[];
  addStaffMember: (staffMember: StaffMember) => void;
  updateStaffMember: (id: string, updated: Partial<StaffMember>) => void;
  deleteStaffMember: (id: string) => void;

  // Photo & Video Gallery Management
  gallery: GalleryPhoto[];
  addGalleryPhoto: (photo: GalleryPhoto) => void;
  updateGalleryPhoto: (id: string, updated: Partial<GalleryPhoto>) => void;
  addMultipleGalleryPhotos: (newPhotos: GalleryPhoto[]) => void;
  deleteGalleryPhoto: (id: string) => void;
  deleteMultipleGalleryPhotos: (ids: string[]) => void;

  // Player CV Management (Auto-created for each player, editable solely by admin)
  playerCvs: Record<string, PlayerCV>;
  getPlayerCV: (playerId: string) => PlayerCV;
  savePlayerCV: (playerId: string, cv: PlayerCV) => void;
  resetPlayerCV: (playerId: string) => void;

  // Standings / Classement du Championnat
  standings: StandingsRow[];
  addStandingsRow: (row: StandingsRow) => void;
  updateStandingsRow: (id: string, updated: Partial<StandingsRow>) => void;
  deleteStandingsRow: (id: string) => void;
  autoSortStandings: () => void;
  resetStandings: () => void;

  // Tactical Formations / Schémas tactiques de l'équipe
  tacticalFormations: TacticalFormation[];
  activeFormationId: string;
  setActiveFormationId: (id: string) => void;
  addTacticalFormation: (formation: TacticalFormation) => void;
  updateTacticalFormation: (id: string, updated: Partial<TacticalFormation>) => void;
  deleteTacticalFormation: (id: string) => void;
  setDefaultTacticalFormation: (id: string) => void;
  resetTacticalFormations: () => void;
}

const DEFAULT_MEMBER: MemberProfile = {
  id: 'mem-1049',
  email: 'supporter.paris@ocparis.fr',
  fullName: 'Alexandre Renard',
  memberTier: 'Gold VIP',
  membershipNumber: 'OCP-75016-VIP',
  memberSince: '2019',
  fidelityPoints: 2450,
  avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80',
  phone: '+33 6 42 78 91 00',
  isTwoFactorEnabled: true,
  twoFactorBackupCodes: ['7491-0238', '1982-4512', '9045-8120', '3318-7742'],
  savedTickets: [
    {
      id: 'tkt-init-1',
      matchId: 'm-up-1',
      matchTitle: 'Académie Future Pro vs Diambars FC',
      matchDate: '18 Mars 2026',
      matchTime: '17:00',
      venue: 'Complexe Sportif de Touba-Mbacké',
      zoneName: 'Tribune Officielle & VIP Touba',
      category: 'VIP',
      seat: 'Siège 42',
      row: 'Rang 07',
      price: 15000,
      holderName: 'Moustapha Diop',
      qrCodeData: 'AFP-TKT-2026-CHAMP-DIAMBARS-VIP42',
      barcode: '9840294810294812',
      purchasedAt: '10/03/2026',
      isOfflineAvailable: true,
    }
  ],
  orderHistory: [
    {
      id: 'cmd-9481',
      date: '02 Mars 2026',
      total: 107.99,
      itemsCount: 1,
      status: 'Livrée',
    },
    {
      id: 'cmd-8391',
      date: '15 Janvier 2026',
      total: 144.98,
      itemsCount: 2,
      status: 'Livrée',
    },
  ],
};

const DEFAULT_NOTIFS: NotificationSettings = {
  liveScores: true,
  halfTimeFullTime: true,
  redCards: true,
  transfers: true,
  ticketSales: true,
  clubNews: true,
  matchReminders: true,
  soundEnabled: true,
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Language (Français uniquement)
  const [language, setLanguageState] = useState<Language>('fr');

  const setLanguage = (_lang: Language) => {
    setLanguageState('fr');
    localStorage.setItem('ocp_lang', 'fr');
  };

  const t = (key: string): string => {
    const langDict = translations[language] || translations.fr;
    return langDict[key] || translations.fr[key] || key;
  };

  // Mode d'affichage standard (sans mode sombre)
  const [darkMode, setDarkMode] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('ocp_dark_mode', 'false');
  }, []);

  const toggleDarkMode = () => setDarkMode(false);

  // Theme Accent
  const [themeAccent, setThemeAccentState] = useState<ThemeAccent>('gold');

  const setThemeAccent = (accent: ThemeAccent) => {
    setThemeAccentState(accent);
    localStorage.setItem('ocp_theme_accent', accent);
  };

  // Active Navigation Tab
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  // Modals & Selections
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [ticketingMatchId, setTicketingMatchId] = useState<string | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedNewsId, setSelectedNewsId] = useState<string | null>(null);

  // Cart
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('ocp_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('ocp_cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (
    product: Product,
    size: string,
    quantity = 1,
    customName?: string,
    customNumber?: number,
    patchBadge?: boolean
  ) => {
    setCart(prev => {
      const existingIndex = prev.findIndex(
        item =>
          item.product.id === product.id &&
          item.size === size &&
          item.customName === customName &&
          item.customNumber === customNumber &&
          item.patchBadge === patchBadge
      );

      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex].quantity += quantity;
        return next;
      } else {
        const newItem: CartItem = {
          id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          product,
          size,
          quantity,
          customName,
          customNumber,
          patchBadge,
        };
        return [...prev, newItem];
      }
    });
    setIsCartDrawerOpen(true);
    showToast('Boutique Officielle', `${product.name} ajouté au panier !`, 'success');
  };

  const updateCartQuantity = (id: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(id);
      return;
    }
    setCart(prev => prev.map(item => (item.id === id ? { ...item, quantity: qty } : item)));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const clearCart = () => setCart([]);

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce((acc, item) => {
    let itemPrice = item.product.price;
    if (item.customName || item.customNumber) itemPrice += 15;
    if (item.patchBadge) itemPrice += 8;
    return acc + itemPrice * item.quantity;
  }, 0);

  // Member & 2FA
  const [member, setMember] = useState<MemberProfile>(() => {
    try {
      const saved = localStorage.getItem('ocp_member');
      return saved ? JSON.parse(saved) : DEFAULT_MEMBER;
    } catch {
      return DEFAULT_MEMBER;
    }
  });
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [is2FAModalOpen, setIs2FAModalOpen] = useState(false);
  const [pending2FAAction, setPending2FAAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    localStorage.setItem('ocp_member', JSON.stringify(member));
  }, [member]);

  const loginMember = () => {
    setIsLoggedIn(true);
    showToast('Espace Membre', `Bienvenue ${member.fullName || 'Membre'}`, 'success');
  };

  const logoutMember = () => {
    setIsLoggedIn(false);
    showToast('Déconnexion', 'Vous avez été déconnecté avec succès.', 'info');
  };

  const trigger2FAVerification = (onSuccess: () => void) => {
    if (member.isTwoFactorEnabled) {
      setPending2FAAction(() => onSuccess);
      setIs2FAModalOpen(true);
    } else {
      onSuccess();
    }
  };

  const verify2FACode = (code: string): boolean => {
    // Accepts simulated valid 6-digit code e.g. 190404, 75016, or any 6-digit input for instant test
    if (code.length === 6 || code === '1904' || member.twoFactorBackupCodes.includes(code)) {
      setIs2FAModalOpen(false);
      if (pending2FAAction) {
        pending2FAAction();
        setPending2FAAction(null);
      }
      showToast('Sécurité 2FA', 'Authentification à deux facteurs validée avec succès.', 'success');
      return true;
    }
    return false;
  };

  const toggle2FAEnabled = (enabled: boolean) => {
    setMember(prev => ({
      ...prev,
      isTwoFactorEnabled: enabled,
    }));
    showToast(
      'Paramètres Sécurité',
      enabled ? 'Authentification 2FA activée' : 'Authentification 2FA désactivée',
      'info'
    );
  };

  // Purchased Tickets
  const [purchasedTickets, setPurchasedTickets] = useState<Ticket[]>(() => {
    try {
      const saved = localStorage.getItem('ocp_tickets');
      return saved ? JSON.parse(saved) : member.savedTickets;
    } catch {
      return member.savedTickets;
    }
  });

  const addPurchasedTicket = (ticket: Ticket) => {
    setPurchasedTickets(prev => [ticket, ...prev]);
    setMember(prev => ({
      ...prev,
      savedTickets: [ticket, ...prev.savedTickets],
      fidelityPoints: prev.fidelityPoints + Math.round(ticket.price * 2),
    }));
    try {
      localStorage.setItem('ocp_tickets', JSON.stringify([ticket, ...purchasedTickets]));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  };

  // Push Notifications
  const [notifications, setNotifications] = useState<NotificationSettings>(() => {
    try {
      const saved = localStorage.getItem('ocp_notifs');
      return saved ? JSON.parse(saved) : DEFAULT_NOTIFS;
    } catch {
      return DEFAULT_NOTIFS;
    }
  });
  const [isNotifModalOpen, setIsNotifModalOpen] = useState(false);

  const updateNotificationSettings = (newSettings: Partial<NotificationSettings>) => {
    setNotifications(prev => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem('ocp_notifs', JSON.stringify(updated));
      return updated;
    });
    showToast('Notifications Push', 'Préférences mises à jour', 'success');
  };

  const playGoalSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } catch {
      // Ignore audio error if not permitted
    }
  };

  const sendTestNotification = () => {
    if (notifications.soundEnabled) {
      playGoalSound();
    }

    showToast('⚽ BUUUT POUR L’ACADÉMIE FUTURE PRO ! (74\')', 'Le capitaine Pape Modou Cissé nettoie la lucarne sur coup franc direct ! (2 - 1)', 'goal');

    // Attempt browser push notification if supported & granted
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification('⚽ BUT ! Académie Future Pro 2 - 1 Diambars', {
          body: 'Pape Modou Cissé (74\') inscrit son 28e but de la saison au Complexe de Touba !',
          icon: '/icon.svg',
          badge: '/icon.svg',
        });
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            new Notification('⚽ Notification test activée', {
              body: 'Vous recevrez les alertes de buts et de détections de l’Académie Future Pro !',
              icon: '/icon.svg',
            });
          }
        });
      }
    }
  };

  // Social Share
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareData, setShareData] = useState<SocialShareData>({
    title: 'ASC Dialloré - Touba Mbacké',
    text: 'Suivez les matchs, les résultats officiels et l’effectif de l’ASC Dialloré (Touba-Mbacké, Sénégal) !',
    url: typeof window !== 'undefined' ? window.location.href : 'https://ascdiallore.sn',
  });

  const triggerShare = (data: SocialShareData) => {
    setShareData(data);
    setIsShareModalOpen(true);
  };

  // Online / Offline Detection
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const formatSyncTime = () => {
    const now = new Date();
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
  };

  // Cloud Sync
  const [cloudSync, setCloudSync] = useState<CloudSyncState>({
    status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'syncing',
    lastSyncedAt: 'Connexion...',
    pendingChangesCount: 0,
  });

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = (title: string, message: string, type: 'info' | 'success' | 'alert' | 'goal' = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    setToasts(prev => [...prev.slice(-3), { id, title, message, type }]);

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Firebase Admin Authentication State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminChecking, setIsAdminChecking] = useState(true);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState(false);
  const isAdminLoggedInRef = useRef(false);
  isAdminLoggedInRef.current = isAdminLoggedIn;

  // Built-in default ID sets for tombstone tracking on delete
  const DEFAULT_PLAYER_IDS = new Set(INITIAL_ROSTER_TEMPLATES.map(p => p.id));
  const DEFAULT_MATCH_IDS = new Set(MATCHES_DATA.map(m => m.id));
  const DEFAULT_MEMBER_IDS = new Set(MEMBERS_DATA.map(m => m.id));
  const DEFAULT_STAFF_IDS = new Set(STAFF_DATA.map(s => s.id));
  const DEFAULT_GALLERY_IDS = new Set(GALLERY_DATA.map(g => g.id));
  const DEFAULT_STANDINGS_IDS = new Set(INITIAL_STANDINGS_DATA.map(s => s.id));
  const DEFAULT_TACTIC_IDS = new Set(INITIAL_TACTICAL_FORMATIONS.map(f => f.id));

  function mergeWithDefaults<T extends { id: string }>(
    defaults: T[],
    cloudItems: T[],
    deletedIds: Set<string>,
    prependExtraCloud = false
  ): T[] {
    const cloudMap = new Map<string, T>();
    for (const item of cloudItems) {
      if (item?.id) {
        cloudMap.set(item.id, item);
      }
    }

    const mergedDefaults: T[] = [];
    for (const def of defaults) {
      if (deletedIds.has(def.id)) {
        cloudMap.delete(def.id);
        continue;
      }
      const override = cloudMap.get(def.id);
      if (override) {
        mergedDefaults.push({ ...def, ...override });
        cloudMap.delete(def.id);
      } else {
        mergedDefaults.push(def);
      }
    }

    const extraCloud = Array.from(cloudMap.values()).filter(item => !deletedIds.has(item.id));
    return prependExtraCloud ? [...extraCloud, ...mergedDefaults] : [...mergedDefaults, ...extraCloud];
  }

  const normalizeMatchLogos = (list: Match[]): Match[] =>
    list.map(m => {
      const updated = { ...m };
      if (updated.id === 'm-ongam-1' || updated.opponent?.includes('ESCALE')) {
        updated.opponentLogo = '/asc-escale.svg';
        updated.opponent = 'ASC ESCALE DE MBACKÉ';
        updated.awayTeamName = 'ASC ESCALE DE MBACKÉ';
        updated.homeTeamName = 'ASC Dialloré';
      }
      if (updated.opponent?.includes('Manko')) {
        updated.opponentLogo = '/asc-manko.svg';
        updated.awayTeamName = updated.isHome ? 'ASC Manko' : updated.awayTeamName;
        updated.homeTeamName = !updated.isHome ? 'ASC Manko' : updated.homeTeamName;
      }
      if (updated.opponent?.includes('Diambars')) {
        updated.opponentLogo = '/diambars-touba.svg';
      }
      if (updated.opponent?.includes('Touba Football Club') || updated.opponent?.includes('Touba FC')) {
        updated.opponentLogo = '/touba-fc.svg';
      }
      if (updated.opponent?.includes('Élite Mbacké') || updated.opponent?.includes('Elite Mbacke')) {
        updated.opponentLogo = '/elite-mbacke.svg';
      }
      if (updated.homeTeamName === 'Académie Future Pro' || updated.homeTeamName === 'ASC Dialloré') {
        updated.homeTeamName = 'ASC Dialloré';
      }
      if (updated.awayTeamName === 'Académie Future Pro' || updated.awayTeamName === 'ASC Dialloré') {
        updated.awayTeamName = 'ASC Dialloré';
      }
      return updated;
    });

  // Club Information (Dynamic & Cloud-synced)
  const [clubInfo, setClubInfo] = useState<ClubInfo>(() => {
    try {
      const saved = localStorage.getItem('diallore_club_info');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...CLUB_INFO,
          ...parsed,
          backgroundUrls: {
            ...CLUB_INFO.backgroundUrls,
            ...(parsed.backgroundUrls || {}),
          },
        } as ClubInfo;
      }
    } catch (e) {
      console.error(e);
    }
    return CLUB_INFO as ClubInfo;
  });

  // Players Roster
  const [players, setPlayers] = useState<Player[]>(() => {
    try {
      const saved = localStorage.getItem('diallore_players_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return INITIAL_ROSTER_TEMPLATES;
  });

  // Matches
  const [matches, setMatches] = useState<Match[]>(() => {
    try {
      const saved = localStorage.getItem('diallore_matches_data');
      if (saved) {
        const parsed: Match[] = JSON.parse(saved);
        if (Array.isArray(parsed)) return normalizeMatchLogos(parsed);
      }
    } catch (e) {
      console.error(e);
    }
    return MATCHES_DATA;
  });

  // Club Members Directory
  const [members, setMembers] = useState<ClubMember[]>(() => {
    try {
      const saved = localStorage.getItem('diallore_club_members');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return MEMBERS_DATA;
  });

  // Staff & Management
  const [staff, setStaff] = useState<StaffMember[]>(() => {
    try {
      const saved = localStorage.getItem('diallore_club_staff');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return STAFF_DATA;
  });

  // Photo Gallery
  const [gallery, setGallery] = useState<GalleryPhoto[]>(() => {
    try {
      const saved = localStorage.getItem('diallore_gallery_photos');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return GALLERY_DATA;
  });

  // Player CVs
  const [playerCvs, setPlayerCvs] = useState<Record<string, PlayerCV>>(() => {
    try {
      const saved = localStorage.getItem('diallore_player_cvs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed === 'object' && parsed !== null) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return {};
  });

  // Standings
  const [standings, setStandings] = useState<StandingsRow[]>(() => {
    try {
      const saved = localStorage.getItem('diallore_standings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return INITIAL_STANDINGS_DATA;
  });

  // Tactical Formations
  const [tacticalFormations, setTacticalFormations] = useState<TacticalFormation[]>(() => {
    try {
      const saved = localStorage.getItem('diallore_tactical_formations');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return INITIAL_TACTICAL_FORMATIONS;
  });

  const [activeFormationId, setActiveFormationIdState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('diallore_active_formation_id');
      if (saved) return saved;
    } catch (e) {
      console.error(e);
    }
    return 'tac-433-elite';
  });

  const setActiveFormationId = (id: string) => {
    setActiveFormationIdState(id);
    try {
      localStorage.setItem('diallore_active_formation_id', id);
    } catch (e) {
      console.error(e);
    }
  };

  const applyPublicSnapshot = (snapshot: Awaited<ReturnType<typeof fetchAllPublicClubData>>) => {
    const deletedByCol = {
      players: new Set<string>(),
      matches: new Set<string>(),
      members: new Set<string>(),
      staff: new Set<string>(),
      gallery: new Set<string>(),
      standings: new Set<string>(),
      tactical_formations: new Set<string>(),
    };

    for (const marker of snapshot.deletedDefaults) {
      const prefix = `${marker.collectionName}-`;
      const originalId = marker.id.startsWith(prefix) ? marker.id.slice(prefix.length) : marker.id;
      if (marker.collectionName in deletedByCol) {
        deletedByCol[marker.collectionName].add(originalId);
      }
    }

    if (snapshot.clubConfig) {
      const mergedClub: ClubInfo = {
        ...(CLUB_INFO as ClubInfo),
        ...snapshot.clubConfig,
        backgroundUrls: {
          ...CLUB_INFO.backgroundUrls,
          ...(snapshot.clubConfig.backgroundUrls || {}),
        },
      };
      setClubInfo(mergedClub);
      try {
        localStorage.setItem('diallore_club_info', JSON.stringify(mergedClub));
      } catch {
        // ignore quota
      }
    }

    const mergedPlayers = mergeWithDefaults(
      INITIAL_ROSTER_TEMPLATES,
      snapshot.players,
      deletedByCol.players,
      false
    );
    setPlayers(mergedPlayers);
    try {
      localStorage.setItem('diallore_players_data', JSON.stringify(mergedPlayers));
    } catch {
      // ignore quota
    }

    const mergedMatches = normalizeMatchLogos(
      mergeWithDefaults(MATCHES_DATA, snapshot.matches, deletedByCol.matches, true)
    );
    setMatches(mergedMatches);
    try {
      localStorage.setItem('diallore_matches_data', JSON.stringify(mergedMatches));
    } catch {
      // ignore quota
    }

    const mergedMembers = mergeWithDefaults(
      MEMBERS_DATA,
      snapshot.members,
      deletedByCol.members,
      true
    );
    setMembers(mergedMembers);
    try {
      localStorage.setItem('diallore_club_members', JSON.stringify(mergedMembers));
    } catch {
      // ignore quota
    }

    const mergedStaff = mergeWithDefaults(
      STAFF_DATA,
      snapshot.staff,
      deletedByCol.staff,
      false
    ).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    setStaff(mergedStaff);
    try {
      localStorage.setItem('diallore_club_staff', JSON.stringify(mergedStaff));
    } catch {
      // ignore quota
    }

    const mergedGallery = mergeWithDefaults(
      GALLERY_DATA,
      snapshot.gallery,
      deletedByCol.gallery,
      true
    );
    setGallery(mergedGallery);
    try {
      localStorage.setItem('diallore_gallery_photos', JSON.stringify(mergedGallery));
    } catch {
      // ignore quota
    }

    const mergedStandings = mergeWithDefaults(
      INITIAL_STANDINGS_DATA,
      snapshot.standings,
      deletedByCol.standings,
      false
    ).sort((a, b) => a.position - b.position);
    setStandings(mergedStandings);
    try {
      localStorage.setItem('diallore_standings', JSON.stringify(mergedStandings));
    } catch {
      // ignore quota
    }

    const mergedFormations = mergeWithDefaults(
      INITIAL_TACTICAL_FORMATIONS,
      snapshot.tacticalFormations,
      deletedByCol.tactical_formations,
      true
    );
    setTacticalFormations(mergedFormations);
    try {
      localStorage.setItem('diallore_tactical_formations', JSON.stringify(mergedFormations));
    } catch {
      // ignore quota
    }

    if (Object.keys(snapshot.playerCvs).length > 0) {
      setPlayerCvs(prev => {
        const next = { ...prev, ...snapshot.playerCvs };
        try {
          localStorage.setItem('diallore_player_cvs', JSON.stringify(next));
        } catch {
          // ignore quota
        }
        return next;
      });
    }

    return { mergedMembers, mergedStaff };
  };

  const hydrateAdminPrivateContacts = async (
    memberList: ClubMember[],
    staffList: StaffMember[]
  ) => {
    try {
      const { memberContacts, staffContacts } = await fetchAdminPrivateContacts(
        memberList.map(m => m.id),
        staffList.map(s => s.id)
      );
      if (Object.keys(memberContacts).length > 0) {
        setMembers(prev =>
          prev.map(m => (memberContacts[m.id] ? { ...m, ...memberContacts[m.id] } : m))
        );
      }
      if (Object.keys(staffContacts).length > 0) {
        setStaff(prev =>
          prev.map(s => (staffContacts[s.id] ? { ...s, ...staffContacts[s.id] } : s))
        );
      }
    } catch (err) {
      console.error('Failed to load private admin contacts:', err);
    }
  };

  const triggerCloudSync = async (silent = false) => {
    if (!isOnline) {
      setCloudSync(prev => ({ ...prev, status: 'offline' }));
      return;
    }

    setCloudSync(prev => ({ ...prev, status: 'syncing' }));
    try {
      const connected = await testConnection();
      if (!connected) {
        setCloudSync(prev => ({ ...prev, status: 'offline' }));
        if (!silent) {
          showToast(
            'Connexion Cloud indisponible',
            'Impossible de joindre le serveur Firebase pour le moment. Les données locales restent affichées.',
            'alert'
          );
        }
        return;
      }

      const snapshot = await fetchAllPublicClubData();
      const { mergedMembers, mergedStaff } = applyPublicSnapshot(snapshot);
      if (isAdminLoggedInRef.current) {
        await hydrateAdminPrivateContacts(mergedMembers, mergedStaff);
      }

      const timeString = formatSyncTime();
      setCloudSync({
        status: 'synced',
        lastSyncedAt: timeString,
        pendingChangesCount: 0,
      });

      if (!silent) {
        showToast('Base de données Cloud', `Données synchronisées en ligne (${timeString})`, 'info');
      }
    } catch (err) {
      console.error('Cloud sync failed:', err);
      setCloudSync(prev => ({ ...prev, status: 'error' }));
      if (!silent) {
        showToast('Synchronisation', 'Impossible de charger les dernières données en ligne.', 'alert');
      }
    }
  };

  const membersRef = useRef(members);
  membersRef.current = members;
  const staffRef = useRef(staff);
  staffRef.current = staff;

  // Online / Offline Detection
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('Connexion rétablie', 'Vous êtes de nouveau en ligne. Synchronisation en cours...', 'success');
      void triggerCloudSync(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setCloudSync(prev => ({ ...prev, status: 'offline' }));
      showToast('Mode Hors Ligne', 'Connexion coupée. Les données en cache restent accessibles.', 'alert');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Initial Cloud Fetch + Auth Listener
  useEffect(() => {
    try {
      localStorage.removeItem('diallore_admin_pwd');
      sessionStorage.removeItem('diallore_admin_logged');
    } catch {
      // ignore storage access errors
    }

    void triggerCloudSync(true);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        isAdminLoggedInRef.current = false;
        setIsAdminLoggedIn(false);
        setAdminAuthError(null);
        setIsAdminChecking(false);
        setAuthReady(true);
        return;
      }

      setIsAdminChecking(true);
      try {
        const allowed = await checkIsFirebaseAdmin(user);
        isAdminLoggedInRef.current = allowed;
        setIsAdminLoggedIn(allowed);
        if (allowed) {
          setAdminAuthError(null);
          await hydrateAdminPrivateContacts(membersRef.current, staffRef.current);
        } else {
          setAdminAuthError(
            `Le compte ${user.email || user.uid} n'est pas autorisé comme administrateur.`
          );
        }
      } catch (err) {
        console.error('Admin verification failed:', err);
        isAdminLoggedInRef.current = false;
        setIsAdminLoggedIn(false);
        setAdminAuthError('Impossible de vérifier les droits administrateur.');
      } finally {
        setIsAdminChecking(false);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginAdminWithGoogle = async (): Promise<boolean> => {
    setAdminAuthError(null);
    setIsAdminChecking(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const allowed = await checkIsFirebaseAdmin(cred.user);
      setFirebaseUser(cred.user);
      setIsAdminLoggedIn(allowed);
      if (allowed) {
        setAdminAuthError(null);
        await hydrateAdminPrivateContacts(members, staff);
        showToast('Connexion réussie', `Bienvenue ${cred.user.displayName || cred.user.email} dans l'espace administrateur.`, 'success');
        return true;
      }
      const msg = `Le compte ${cred.user.email || cred.user.uid} n'a pas accès à l'administration.`;
      setAdminAuthError(msg);
      showToast('Accès refusé', msg, 'alert');
      return false;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAdminAuthError('Fenêtre de connexion fermée avant validation.');
      } else if (code === 'auth/unauthorized-domain') {
        setAdminAuthError('Ce domaine doit être autorisé dans Firebase Console → Authentication → Settings → Authorized domains.');
        showToast('Domaine non autorisé', 'Ajoutez ce domaine dans Firebase Console (Authentication → Authorized domains).', 'alert');
      } else {
        setAdminAuthError('Erreur lors de la connexion Google.');
        showToast('Erreur de connexion', 'Impossible de finaliser la connexion Google.', 'alert');
      }
      return false;
    } finally {
      setIsAdminChecking(false);
    }
  };

  const logoutAdmin = async (): Promise<void> => {
    try {
      await signOut(auth);
      setIsAdminLoggedIn(false);
      setFirebaseUser(null);
      setAdminAuthError(null);
      // Reload public snapshot without admin PII
      await triggerCloudSync(true);
      showToast('Déconnexion', 'Vous avez été déconnecté de l’espace administrateur.', 'info');
    } catch (err) {
      console.error('Sign out error:', err);
      showToast('Erreur', 'Impossible de vous déconnecter.', 'alert');
    }
  };

  const runCloudWrite = async (
    task: () => Promise<{ skippedDataUrl?: boolean } | void>
  ) => {
    setCloudSync(prev => ({ ...prev, status: 'syncing' }));
    try {
      const res = await task();
      setCloudSync({
        status: 'synced',
        lastSyncedAt: formatSyncTime(),
        pendingChangesCount: 0,
      });
      if (res && res.skippedDataUrl) {
        showToast(
          'Image locale non synchronisée',
          'Utilisez une URL image (https://...) pour que tous les visiteurs la voient en ligne.',
          'alert'
        );
      }
    } catch (err) {
      console.error('Cloud write failed:', err);
      setCloudSync(prev => ({ ...prev, status: 'error' }));
      showToast(
        'Sauvegarde Cloud impossible',
        'Vérifiez votre connexion et votre session administrateur Google.',
        'alert'
      );
    }
  };

  const updateClubInfo = (info: Partial<ClubInfo>) => {
    setClubInfo(prev => {
      const updated = { ...prev, ...info };
      try {
        localStorage.setItem('diallore_club_info', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      void runCloudWrite(() => saveClubConfigToCloud(updated));
      return updated;
    });
    showToast('Club mis à jour', 'Les informations du club ont été modifiées avec succès.', 'success');
  };

  const resetClubInfo = () => {
    setClubInfo(CLUB_INFO as ClubInfo);
    try {
      localStorage.removeItem('diallore_club_info');
    } catch (e) {
      console.error(e);
    }
    void runCloudWrite(() => deleteClubConfigFromCloud());
    showToast('Réinitialisation', 'Les informations du club ont été réinitialisées aux valeurs par défaut.', 'info');
  };

  const savePlayers = (newPlayers: Player[]) => {
    setPlayers(newPlayers);
    try {
      localStorage.setItem('diallore_players_data', JSON.stringify(newPlayers));
    } catch (e) {
      console.error(e);
    }
  };

  const addPlayer = (player: Player) => {
    const updated = [...players, player];
    savePlayers(updated);
    void runCloudWrite(() => savePlayerToCloud(player));
    showToast('Joueur ajouté', `${player.name} a été ajouté à l'effectif.`, 'success');
  };

  const updatePlayer = (id: string, updatedFields: Partial<Player>) => {
    let targetPlayer: Player | undefined;
    const updated = players.map(p => {
      if (p.id === id) {
        targetPlayer = { ...p, ...updatedFields };
        return targetPlayer;
      }
      return p;
    });
    savePlayers(updated);
    if (targetPlayer) {
      const toSave = targetPlayer;
      void runCloudWrite(() => savePlayerToCloud(toSave));
    }
    showToast('Joueur mis à jour', 'Le profil du joueur a été enregistré.', 'success');
  };

  const deletePlayer = (id: string) => {
    const playerToDelete = players.find(p => p.id === id);
    const updated = players.filter(p => p.id !== id);
    savePlayers(updated);
    void runCloudWrite(() => deletePlayerFromCloud(id, DEFAULT_PLAYER_IDS.has(id)));
    showToast('Joueur supprimé', `${playerToDelete?.name || 'Le joueur'} a été retiré de l'effectif.`, 'info');
  };

  const clearAllPlayers = () => {
    const current = [...players];
    savePlayers([]);
    void runCloudWrite(async () => {
      await Promise.all(
        current.map(p => deletePlayerFromCloud(p.id, DEFAULT_PLAYER_IDS.has(p.id)))
      );
    });
    showToast('Effectif effacé', 'Tous les profils des joueurs ont été effacés.', 'info');
  };

  const restoreTemplatePlayers = () => {
    savePlayers(INITIAL_ROSTER_TEMPLATES);
    void runCloudWrite(async () => {
      await Promise.all(INITIAL_ROSTER_TEMPLATES.map(p => savePlayerToCloud(p)));
    });
    showToast('Modèles restaurés', 'Les profils de modèle de l’effectif ont été restaurés.', 'success');
  };

  const saveMatches = (newMatches: Match[]) => {
    setMatches(newMatches);
    try {
      localStorage.setItem('diallore_matches_data', JSON.stringify(newMatches));
    } catch (e) {
      console.error(e);
    }
  };

  const updateMatch = (id: string, updatedFields: Partial<Match>) => {
    let targetMatch: Match | undefined;
    const updated = matches.map(m => {
      if (m.id === id) {
        targetMatch = { ...m, ...updatedFields };
        return targetMatch;
      }
      return m;
    });
    saveMatches(updated);
    if (targetMatch) {
      const toSave = targetMatch;
      void runCloudWrite(() => saveMatchToCloud(toSave));
    }
    showToast('Match mis à jour', 'Les informations du match ont été enregistrées.', 'success');
  };

  const addMatch = (match: Match) => {
    const updated = [match, ...matches];
    saveMatches(updated);
    void runCloudWrite(() => saveMatchToCloud(match));
    showToast('Match programmé', 'La nouvelle rencontre a été ajoutée.', 'success');
  };

  const deleteMatch = (id: string) => {
    const updated = matches.filter(m => m.id !== id);
    saveMatches(updated);
    void runCloudWrite(() => deleteMatchFromCloud(id, DEFAULT_MATCH_IDS.has(id)));
    showToast('Match supprimé', 'La rencontre a été retirée.', 'info');
  };

  const doesProfileMatchClubMember = (profile: MemberProfile, clubMem: ClubMember) => {
    if (!profile.fullName && !profile.id && !profile.email && !profile.membershipNumber) return false;
    return (
      clubMem.id === profile.id ||
      (!!profile.fullName && clubMem.fullName.trim().toLowerCase() === profile.fullName.trim().toLowerCase()) ||
      (!!profile.email && !!clubMem.email && clubMem.email.trim().toLowerCase() === profile.email.trim().toLowerCase()) ||
      (!!profile.membershipNumber && clubMem.membershipNumber === profile.membershipNumber)
    );
  };

  useEffect(() => {
    if (!member.fullName && !member.avatarUrl) return;
    const stillExists = members.some(m => doesProfileMatchClubMember(member, m));
    if (!stillExists) {
      setMember(prev => ({
        ...prev,
        id: '',
        fullName: '',
        email: '',
        phone: '',
        avatarUrl: '',
        membershipNumber: '',
      }));
      setIsLoggedIn(false);
    }
  }, [members]);

  const saveMembers = (newMembers: ClubMember[]) => {
    setMembers(newMembers);
    try {
      localStorage.setItem('diallore_club_members', JSON.stringify(newMembers));
    } catch (e) {
      console.error(e);
    }
  };

  const addMember = (newMem: ClubMember) => {
    const updated = [newMem, ...members];
    saveMembers(updated);
    void runCloudWrite(() => saveMemberToCloud(newMem));
    showToast('Membre ajouté', `${newMem.fullName} a été inscrit avec succès.`, 'success');
  };

  const updateMember = (id: string, updatedFields: Partial<ClubMember>) => {
    const targetBefore = members.find(m => m.id === id);
    let targetMember: ClubMember | undefined;
    const updated = members.map(m => {
      if (m.id === id) {
        targetMember = { ...m, ...updatedFields };
        return targetMember;
      }
      return m;
    });
    saveMembers(updated);
    if (targetMember) {
      const toSave = targetMember;
      void runCloudWrite(() => saveMemberToCloud(toSave));
    }
    if (targetBefore && doesProfileMatchClubMember(member, targetBefore)) {
      setMember(prev => ({
        ...prev,
        fullName: updatedFields.fullName ?? prev.fullName,
        email: updatedFields.email ?? prev.email,
        phone: updatedFields.phone ?? prev.phone,
        avatarUrl: updatedFields.avatarUrl ?? prev.avatarUrl,
        membershipNumber: updatedFields.membershipNumber ?? prev.membershipNumber,
        memberTier: (updatedFields.tier as MemberProfile['memberTier']) ?? prev.memberTier,
      }));
    }
    showToast('Membre mis à jour', 'Fiche adhérent actualisée.', 'success');
  };

  const deleteMember = (id: string) => {
    const memberToDelete = members.find(m => m.id === id);
    const updated = members.filter(m => m.id !== id);
    saveMembers(updated);
    void runCloudWrite(() => deleteMemberFromCloud(id, DEFAULT_MEMBER_IDS.has(id)));
    if (memberToDelete && doesProfileMatchClubMember(member, memberToDelete)) {
      setMember(prev => ({
        ...prev,
        id: '',
        fullName: '',
        email: '',
        phone: '',
        avatarUrl: '',
        membershipNumber: '',
      }));
      setIsLoggedIn(false);
    }
    showToast('Membre supprimé', `${memberToDelete?.fullName || 'Le membre'} a été retiré de la liste.`, 'info');
  };

  const addMultipleMembers = (newMems: ClubMember[]) => {
    if (!newMems || newMems.length === 0) return;
    const updated = [...newMems, ...members];
    saveMembers(updated);
    void runCloudWrite(async () => {
      let skipped = false;
      for (const m of newMems) {
        const res = await saveMemberToCloud(m);
        if (res.skippedDataUrl) skipped = true;
      }
      return { skippedDataUrl: skipped };
    });
    showToast('Membres inscrits', `${newMems.length} membres ont été inscrits avec succès.`, 'success');
  };

  const deleteMultipleMembers = (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const deletedMembers = members.filter(m => ids.includes(m.id));
    const updated = members.filter(m => !ids.includes(m.id));
    saveMembers(updated);
    void runCloudWrite(async () => {
      await Promise.all(
        ids.map(id => deleteMemberFromCloud(id, DEFAULT_MEMBER_IDS.has(id)))
      );
    });
    if (deletedMembers.some(m => doesProfileMatchClubMember(member, m))) {
      setMember(prev => ({
        ...prev,
        id: '',
        fullName: '',
        email: '',
        phone: '',
        avatarUrl: '',
        membershipNumber: '',
      }));
      setIsLoggedIn(false);
    }
    showToast('Membres supprimés', `${ids.length} membre${ids.length > 1 ? 's ont été retirés' : ' a été retiré'} de la liste.`, 'info');
  };

  const saveStaff = (newStaff: StaffMember[]) => {
    setStaff(newStaff);
    try {
      localStorage.setItem('diallore_club_staff', JSON.stringify(newStaff));
    } catch (e) {
      console.error(e);
    }
  };

  const addStaffMember = (newStaffMember: StaffMember) => {
    const updated = [...staff, newStaffMember];
    saveStaff(updated);
    void runCloudWrite(() => saveStaffToCloud(newStaffMember));
    showToast('Staff ajouté', `${newStaffMember.name} ajouté à la direction / encadrement.`, 'success');
  };

  const updateStaffMember = (id: string, updatedFields: Partial<StaffMember>) => {
    let targetStaff: StaffMember | undefined;
    const updated = staff.map(s => {
      if (s.id === id) {
        targetStaff = { ...s, ...updatedFields };
        return targetStaff;
      }
      return s;
    });
    saveStaff(updated);
    if (targetStaff) {
      const toSave = targetStaff;
      void runCloudWrite(() => saveStaffToCloud(toSave));
    }
    showToast('Staff mis à jour', 'Informations enregistrées.', 'success');
  };

  const deleteStaffMember = (id: string) => {
    const updated = staff.filter(s => s.id !== id);
    saveStaff(updated);
    void runCloudWrite(() => deleteStaffFromCloud(id, DEFAULT_STAFF_IDS.has(id)));
    showToast('Membre du staff retiré', 'Suppression effectuée.', 'info');
  };

  const saveGallery = (newGallery: GalleryPhoto[]) => {
    setGallery(newGallery);
    try {
      localStorage.setItem('diallore_gallery_photos', JSON.stringify(newGallery));
    } catch (e) {
      console.error(e);
    }
  };

  const addGalleryPhoto = (photo: GalleryPhoto) => {
    const updated = [photo, ...gallery];
    saveGallery(updated);
    void runCloudWrite(() => saveGalleryItemToCloud(photo));
    const isVideo = photo.mediaType === 'video';
    showToast(
      isVideo ? 'Vidéo publiée' : 'Photo ajoutée',
      isVideo
        ? 'La vidéo a été publiée avec succès dans la galerie officielle.'
        : 'Le cliché a été publié dans la galerie officielle.',
      'success'
    );
  };

  const updateGalleryPhoto = (id: string, updatedFields: Partial<GalleryPhoto>) => {
    let targetPhoto: GalleryPhoto | undefined;
    const updated = gallery.map(item => {
      if (item.id === id) {
        targetPhoto = { ...item, ...updatedFields };
        return targetPhoto;
      }
      return item;
    });
    saveGallery(updated);
    if (targetPhoto) {
      const toSave = targetPhoto;
      void runCloudWrite(() => saveGalleryItemToCloud(toSave));
    }
    const item = gallery.find(g => g.id === id);
    const isVideo = item?.mediaType === 'video' || updatedFields.mediaType === 'video';
    showToast(
      isVideo ? 'Vidéo mise à jour' : 'Photo mise à jour',
      'Les modifications ont été enregistrées avec succès dans la galerie.',
      'success'
    );
  };

  const deleteGalleryPhoto = (id: string) => {
    const photoToDelete = gallery.find(g => g.id === id);
    const updated = gallery.filter(g => g.id !== id);
    saveGallery(updated);
    void runCloudWrite(() => deleteGalleryItemFromCloud(id, DEFAULT_GALLERY_IDS.has(id)));
    const isVideo = photoToDelete?.mediaType === 'video';
    showToast(
      isVideo ? 'Vidéo supprimée' : 'Photo supprimée',
      `${photoToDelete?.title || (isVideo ? 'La vidéo' : 'La photo')} a été retirée de la galerie.`,
      'info'
    );
  };

  const addMultipleGalleryPhotos = (newPhotos: GalleryPhoto[]) => {
    if (!newPhotos || newPhotos.length === 0) return;
    const updated = [...newPhotos, ...gallery];
    saveGallery(updated);
    void runCloudWrite(async () => {
      let skipped = false;
      for (const photo of newPhotos) {
        const res = await saveGalleryItemToCloud(photo);
        if (res.skippedDataUrl) skipped = true;
      }
      return { skippedDataUrl: skipped };
    });
    showToast('Médias publiés', `${newPhotos.length} éléments ont été ajoutés à la galerie.`, 'success');
  };

  const deleteMultipleGalleryPhotos = (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const updated = gallery.filter(g => !ids.includes(g.id));
    saveGallery(updated);
    void runCloudWrite(async () => {
      await Promise.all(
        ids.map(id => deleteGalleryItemFromCloud(id, DEFAULT_GALLERY_IDS.has(id)))
      );
    });
    showToast('Suppression terminée', `${ids.length} élément${ids.length > 1 ? 's ont été retirés' : ' a été retiré'} de la galerie.`, 'info');
  };

  const savePlayerCvsToStorage = (updated: Record<string, PlayerCV>) => {
    setPlayerCvs(updated);
    try {
      localStorage.setItem('diallore_player_cvs', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  };

  const getPlayerCV = (playerId: string): PlayerCV => {
    if (playerCvs[playerId]) return playerCvs[playerId];
    const targetPlayer =
      players.find(p => p.id === playerId) ||
      INITIAL_ROSTER_TEMPLATES.find(p => p.id === playerId) ||
      players[0] ||
      INITIAL_ROSTER_TEMPLATES[0];
    return generateDefaultPlayerCV(targetPlayer, clubInfo);
  };

  const savePlayerCV = (playerId: string, cv: PlayerCV) => {
    const nextCv: PlayerCV = {
      ...cv,
      playerId,
      isCustomized: true,
      lastModifiedAt: new Date().toISOString(),
      lastModifiedBy: firebaseUser?.email || 'Administrateur ASC Dialloré',
    };
    const updated = {
      ...playerCvs,
      [playerId]: nextCv,
    };
    savePlayerCvsToStorage(updated);
    void runCloudWrite(() => savePlayerCVToCloud(nextCv));
    showToast('CV Sportif Enregistré', `Le CV officiel a été mis à jour par l'administrateur.`, 'success');
  };

  const resetPlayerCV = (playerId: string) => {
    const targetPlayer =
      players.find(p => p.id === playerId) ||
      INITIAL_ROSTER_TEMPLATES.find(p => p.id === playerId) ||
      players[0];
    const autoCV = generateDefaultPlayerCV(targetPlayer, clubInfo);
    const updated = {
      ...playerCvs,
      [playerId]: autoCV,
    };
    savePlayerCvsToStorage(updated);
    void runCloudWrite(() => deletePlayerCVFromCloud(playerId));
    showToast('CV Réinitialisé', 'Le CV a été régénéré automatiquement.', 'info');
  };

  const saveStandingsToStorage = (updated: StandingsRow[]) => {
    setStandings(updated);
    try {
      localStorage.setItem('diallore_standings', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  };

  const addStandingsRow = (row: StandingsRow) => {
    const nextPos = row.position || standings.length + 1;
    const computedDiff = row.goalDifference !== undefined ? row.goalDifference : (row.goalsFor - row.goalsAgainst);
    const computedPts = row.points !== undefined ? row.points : (row.won * 3 + row.drawn);
    const newRow: StandingsRow = {
      ...row,
      position: nextPos,
      goalDifference: computedDiff,
      points: computedPts,
    };
    const updated = [...standings, newRow];
    saveStandingsToStorage(updated);
    void runCloudWrite(() => saveStandingsRowToCloud(newRow));
    showToast('Équipe ajoutée', `${row.teamName} a été intégrée au classement officiel.`, 'success');
  };

  const updateStandingsRow = (id: string, updatedFields: Partial<StandingsRow>) => {
    let targetRow: StandingsRow | undefined;
    const updated = standings.map(row => {
      if (row.id !== id) return row;
      const merged = { ...row, ...updatedFields };
      if (updatedFields.goalsFor !== undefined || updatedFields.goalsAgainst !== undefined) {
        merged.goalDifference = merged.goalsFor - merged.goalsAgainst;
      }
      if (updatedFields.won !== undefined || updatedFields.drawn !== undefined) {
        merged.points = merged.won * 3 + merged.drawn;
      }
      targetRow = merged;
      return merged;
    });
    saveStandingsToStorage(updated);
    if (targetRow) {
      const toSave = targetRow;
      void runCloudWrite(() => saveStandingsRowToCloud(toSave));
    }
    showToast('Classement mis à jour', 'Les statistiques ont été enregistrées avec succès.', 'success');
  };

  const deleteStandingsRow = (id: string) => {
    const target = standings.find(s => s.id === id);
    const updated = standings
      .filter(s => s.id !== id)
      .map((row, index) => ({ ...row, position: index + 1 }));
    saveStandingsToStorage(updated);
    void runCloudWrite(async () => {
      await deleteStandingsRowFromCloud(id, DEFAULT_STANDINGS_IDS.has(id));
      await saveStandingsOrderToCloud(updated);
    });
    showToast('Équipe retirée', `${target?.teamName || "L'équipe"} a été retirée du classement.`, 'info');
  };

  const autoSortStandings = () => {
    const sorted = [...standings].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      return a.goalsAgainst - b.goalsAgainst;
    }).map((row, index) => ({
      ...row,
      position: index + 1,
    }));
    saveStandingsToStorage(sorted);
    void runCloudWrite(() => saveStandingsOrderToCloud(sorted));
    showToast('Classement trié', 'Le tableau a été recalculé et trié selon les critères officiels.', 'success');
  };

  const resetStandings = () => {
    const extras = standings.filter(s => !DEFAULT_STANDINGS_IDS.has(s.id));
    saveStandingsToStorage(INITIAL_STANDINGS_DATA);
    void runCloudWrite(async () => {
      await Promise.all(extras.map(s => deleteStandingsRowFromCloud(s.id, false)));
      await saveStandingsOrderToCloud(INITIAL_STANDINGS_DATA);
    });
    showToast('Classement réinitialisé', 'Le tableau a été restauré aux valeurs officielles de l’ONGAM.', 'info');
  };

  const saveTacticalFormationsToStorage = (updated: TacticalFormation[]) => {
    setTacticalFormations(updated);
    try {
      localStorage.setItem('diallore_tactical_formations', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  };

  const addTacticalFormation = (formation: TacticalFormation) => {
    const updated = [formation, ...tacticalFormations];
    saveTacticalFormationsToStorage(updated);
    void runCloudWrite(() => saveTacticalFormationToCloud(formation));
    showToast('Schéma tactique créé', `La formation « ${formation.name} » a été enregistrée.`, 'success');
  };

  const updateTacticalFormation = (id: string, updatedFields: Partial<TacticalFormation>) => {
    let targetFormation: TacticalFormation | undefined;
    const updated = tacticalFormations.map(f => {
      if (f.id === id) {
        targetFormation = { ...f, ...updatedFields, updatedAt: new Date().toLocaleDateString('fr-FR') };
        return targetFormation;
      }
      return f;
    });
    saveTacticalFormationsToStorage(updated);
    if (targetFormation) {
      const toSave = targetFormation;
      void runCloudWrite(() => saveTacticalFormationToCloud(toSave));
    }
    showToast('Schéma tactique mis à jour', 'Le dispositif et le placement des joueurs ont été enregistrés.', 'success');
  };

  const deleteTacticalFormation = (id: string) => {
    const target = tacticalFormations.find(f => f.id === id);
    if (tacticalFormations.length <= 1) {
      showToast('Action impossible', 'Vous devez conserver au moins un schéma tactique dans l’effectif.', 'alert');
      return;
    }
    const updated = tacticalFormations.filter(f => f.id !== id);
    saveTacticalFormationsToStorage(updated);
    void runCloudWrite(() => deleteTacticalFormationFromCloud(id, DEFAULT_TACTIC_IDS.has(id)));
    if (activeFormationId === id) {
      setActiveFormationId(updated[0].id);
    }
    showToast('Schéma supprimé', `La formation « ${target?.name || ''} » a été retirée.`, 'info');
  };

  const setDefaultTacticalFormation = (id: string) => {
    const updated = tacticalFormations.map(f => ({
      ...f,
      isDefault: f.id === id,
    }));
    saveTacticalFormationsToStorage(updated);
    setActiveFormationId(id);
    void runCloudWrite(() => saveAllTacticalFormationsToCloud(updated));
    const target = tacticalFormations.find(f => f.id === id);
    showToast('Formation titulaire active', `« ${target?.name} » est désormais le schéma officiel de Coach Gagne.`, 'success');
  };

  const resetTacticalFormations = () => {
    const extras = tacticalFormations.filter(f => !DEFAULT_TACTIC_IDS.has(f.id));
    saveTacticalFormationsToStorage(INITIAL_TACTICAL_FORMATIONS);
    setActiveFormationId('tac-433-elite');
    void runCloudWrite(async () => {
      await Promise.all(extras.map(f => deleteTacticalFormationFromCloud(f.id, false)));
      await saveAllTacticalFormationsToCloud(INITIAL_TACTICAL_FORMATIONS);
    });
    showToast('Formations réinitialisées', 'Les schémas officiels de Coach Gagne ont été restaurés.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        darkMode,
        toggleDarkMode,
        themeAccent,
        setThemeAccent,
        activeTab,
        setActiveTab,
        selectedMatchId,
        setSelectedMatchId,
        ticketingMatchId,
        setTicketingMatchId,
        selectedPlayerId,
        setSelectedPlayerId,
        selectedNewsId,
        setSelectedNewsId,
        cart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        isCartDrawerOpen,
        setIsCartDrawerOpen,
        member,
        isLoggedIn,
        loginMember,
        logoutMember,
        is2FAModalOpen,
        setIs2FAModalOpen,
        verify2FACode,
        toggle2FAEnabled,
        trigger2FAVerification,
        notifications,
        updateNotificationSettings,
        isNotifModalOpen,
        setIsNotifModalOpen,
        sendTestNotification,
        isShareModalOpen,
        setIsShareModalOpen,
        shareData,
        triggerShare,
        isOnline,
        cloudSync,
        triggerCloudSync,
        purchasedTickets,
        addPurchasedTicket,
        toasts,
        showToast,
        removeToast,
        isAdminLoggedIn,
        authReady,
        isAdminChecking,
        firebaseUser,
        adminAuthError,
        loginAdminWithGoogle,
        logoutAdmin,
        isAdminLoginModalOpen,
        setIsAdminLoginModalOpen,
        clubInfo,
        updateClubInfo,
        resetClubInfo,
        players,
        addPlayer,
        updatePlayer,
        deletePlayer,
        clearAllPlayers,
        restoreTemplatePlayers,
        matches,
        updateMatch,
        addMatch,
        deleteMatch,
        members,
        addMember,
        addMultipleMembers,
        updateMember,
        deleteMember,
        deleteMultipleMembers,
        staff,
        addStaffMember,
        updateStaffMember,
        deleteStaffMember,
        gallery,
        addGalleryPhoto,
        updateGalleryPhoto,
        addMultipleGalleryPhotos,
        deleteGalleryPhoto,
        deleteMultipleGalleryPhotos,
        playerCvs,
        getPlayerCV,
        savePlayerCV,
        resetPlayerCV,
        standings,
        addStandingsRow,
        updateStandingsRow,
        deleteStandingsRow,
        autoSortStandings,
        resetStandings,
        tacticalFormations,
        activeFormationId,
        setActiveFormationId,
        addTacticalFormation,
        updateTacticalFormation,
        deleteTacticalFormation,
        setDefaultTacticalFormation,
        resetTacticalFormations,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
