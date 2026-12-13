import { useState, useEffect, useCallback, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  LayoutDashboard,
  Building2,
  UserPlus,
  Gamepad2,
  BarChart3,
  Receipt,
  Code2,
  Database,
  Pause,
  Play,
  ShieldAlert,
  ChevronDown,
  LogIn,
  UserCircle2,
} from 'lucide-react';
import { GameMeta, GameSlug, MonetizationConfig } from './types/console';
import {
  AdminLiveEvent,
  AdminPermissions,
  AdminRole,
  AdminTab,
  DatabaseMode,
  GlobalGameStats,
  LiveTrendPoint,
  ManagedAdminUser,
  PartnerApplication,
  TenantApp,
  TenantInvoice,
} from './types/admin';
import { GAMES_CATALOG } from './data/gamesCatalog';
import {
  PLAN_DEFAULTS,
  buildInitialTrend,
  generateAppId,
  generateEmbedKey,
  loadEvents,
  loadGlobalGames,
  loadInvoices,
  loadManagedAdmins,
  loadPartnerApplications,
  loadRestrictSensitiveToOwner,
  loadTenants,
  resetAllAdminDemoData,
  saveEvents,
  saveGlobalGames,
  saveInvoices,
  saveManagedAdmins,
  savePartnerApplications,
  saveRestrictSensitiveToOwner,
  saveTenants,
} from './data/adminSeed';
import { ConsoleLauncher } from './components/ConsoleLauncher';
import { GamePlayerModal } from './components/GamePlayerModal';
import { DashboardOverview } from './components/admin/DashboardOverview';
import { TenantManager } from './components/admin/TenantManager';
import { PartnerOnboardingView } from './components/admin/PartnerOnboardingView';
import { GameCatalogAdmin } from './components/admin/GameCatalogAdmin';
import { AnalyticsExportView } from './components/admin/AnalyticsExportView';
import { FinanceBillingView } from './components/admin/FinanceBillingView';
import { SdkSandboxAdmin } from './components/admin/SdkSandboxAdmin';
import { FirebaseConfigPanel } from './components/admin/FirebaseConfigPanel';
import { AdminProfileHub } from './components/admin/AdminProfileHub';
import { signInWithGooglePopup, subscribeFirebaseAuth } from './lib/firebase';
import {
  deleteManagedAdminFromFirestore,
  pushEventToFirestore,
  seedFirestoreIfEmpty,
  subscribeFirestoreCollections,
  syncApplicationToFirestore,
  syncGameStatToFirestore,
  syncInvoiceToFirestore,
  syncManagedAdminToFirestore,
  syncTenantToFirestore,
} from './lib/firestoreSync';
import {
  getMonetizationConfig,
  getStoredBalance,
  getStoredHighScores,
  setStoredBalance,
  updateHighScoreIfBetter,
} from './utils/storage';
import { soundEngine } from './utils/sound';
import { emitConsoleEvent, parseEmbedParams } from './utils/sdkBridge';

const BOTTOM_NAV_ITEMS: Array<{
  id: 'overview' | 'games' | 'finance' | 'profile';
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Dasbor', shortLabel: 'Dasbor', icon: LayoutDashboard },
  { id: 'games', label: 'Katalog Mini Game', shortLabel: 'Mini Game', icon: Gamepad2 },
  { id: 'finance', label: 'Opsi Billing', shortLabel: 'Billing', icon: Receipt },
  { id: 'profile', label: 'Profil Admin', shortLabel: 'Profil', icon: UserCircle2 },
];

const PROFILE_SUB_TABS: Array<{ id: AdminTab; label: string; icon: typeof UserCircle2 }> = [
  { id: 'profile', label: 'Akun & Profil', icon: UserCircle2 },
  { id: 'tenants', label: 'Manajemen Penyewa', icon: Building2 },
  { id: 'onboarding', label: 'Pendaftaran Mitra', icon: UserPlus },
  { id: 'analytics', label: 'Statistik & Ekspor', icon: BarChart3 },
  { id: 'sdk', label: 'SDK Embed & Sandbox', icon: Code2 },
  { id: 'firebase', label: 'Firebase & Sistem', icon: Database },
];

const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Dasbor',
  games: 'Katalog Mini Game',
  finance: 'Opsi Billing',
  profile: 'Profil Admin',
  tenants: 'Profil Admin · Manajemen Penyewa',
  onboarding: 'Profil Admin · Pendaftaran Mitra',
  analytics: 'Profil Admin · Statistik & Ekspor',
  sdk: 'Profil Admin · SDK Embed & Sandbox',
  firebase: 'Profil Admin · Firebase & Sistem',
};

const ADMIN_ROLES: AdminRole[] = [
  'DEE · Super Admin',
  'Ops · Billing & Finance',
  'Tech · SDK Reviewer',
];

export default function App() {
  const embedParams = useMemo(() => parseEmbedParams(), []);

  // Admin Cloud persistent state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [adminRole, setAdminRole] = useState<AdminRole>('DEE · Super Admin');
  const [isLiveStream, setIsLiveStream] = useState(true);

  const [tenants, setTenants] = useState<TenantApp[]>(() => loadTenants());
  const [partnerApplications, setPartnerApplications] = useState<PartnerApplication[]>(() =>
    loadPartnerApplications()
  );
  const [globalGames, setGlobalGames] = useState<Record<GameSlug, GlobalGameStats>>(() =>
    loadGlobalGames()
  );
  const [invoices, setInvoices] = useState<TenantInvoice[]>(() => loadInvoices());
  const [liveEvents, setLiveEvents] = useState<AdminLiveEvent[]>(() => loadEvents());
  const [managedAdmins, setManagedAdmins] = useState<ManagedAdminUser[]>(() => loadManagedAdmins());
  const [activeAdminId, setActiveAdminId] = useState<string>('adm_owner_dee');
  const [restrictSensitiveToOwner, setRestrictSensitiveToOwner] = useState<boolean>(() =>
    loadRestrictSensitiveToOwner()
  );
  const [trendData, setTrendData] = useState<LiveTrendPoint[]>(() => buildInitialTrend());
  const [newUsersToday, setNewUsersToday] = useState(348);
  const newUsersYesterday = 312;

  const activeOperator = useMemo(() => {
    return managedAdmins.find((a) => a.id === activeAdminId) || managedAdmins[0];
  }, [managedAdmins, activeAdminId]);

  const effectivePermissions = useMemo<AdminPermissions>(() => {
    if (!activeOperator || !activeOperator.active) {
      return {
        manageTenants: false,
        manageOnboarding: false,
        manageGames: false,
        manageBilling: false,
        accessSdkExport: false,
        manageSystem: false,
      };
    }
    return activeOperator.permissions;
  }, [activeOperator]);

  const canResetDemo =
    Boolean(activeOperator?.active) &&
    (Boolean(activeOperator?.isOwner) ||
      (!restrictSensitiveToOwner && effectivePermissions.manageSystem));

  const [openAddTenantSignal, setOpenAddTenantSignal] = useState(0);
  const [sdkSelectedTenantId, setSdkSelectedTenantId] = useState<string | null>(null);

  // Cloud Firestore & Auth real-time connection state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [dbMode, setDbMode] = useState<DatabaseMode>('local');
  const [dbStatusMessage, setDbStatusMessage] = useState<string>(
    'Memeriksa sesi autentikasi Firebase...'
  );
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [firebaseReconnectKey, setFirebaseReconnectKey] = useState(0);

  // Player / Game state (shared by Uji Mainkan & Embed Mode)
  const [balance, setBalance] = useState<number>(() => getStoredBalance());
  const [highScores, setHighScores] = useState<Record<string, number>>(() => getStoredHighScores());
  const [monetization] = useState<MonetizationConfig>(() => getMonetizationConfig());
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Match tenant when running in embed mode
  const embeddedTenant = useMemo(() => {
    if (!embedParams.isEmbed) return null;
    return (
      tenants.find(
        (t) =>
          (embedParams.appId && t.appId === embedParams.appId) ||
          t.appId === embedParams.partnerId
      ) || null
    );
  }, [embedParams, tenants]);

  const allowedEmbedSlugs = useMemo<GameSlug[]>(() => {
    const globallyEnabled = GAMES_CATALOG.filter(
      (g) => globalGames[g.slug]?.enabled !== false
    ).map((g) => g.slug);

    if (!embeddedTenant) return globallyEnabled;
    const tenantSet = new Set(embeddedTenant.allowedGames);
    return globallyEnabled.filter((slug) => tenantSet.has(slug));
  }, [embeddedTenant, globalGames]);

  const [activeGame, setActiveGame] = useState<GameMeta | null>(() => {
    if (embedParams.isEmbed && embedParams.mode === 'single_game') {
      return (
        GAMES_CATALOG.find((g) => g.slug === embedParams.gameSlug) || GAMES_CATALOG[0]
      );
    }
    return null;
  });

  const effectiveMonetization = useMemo<MonetizationConfig>(() => {
    if (!embedParams.isEmbed) return monetization;
    return {
      ...monetization,
      interstitialEnabled:
        embedParams.adMode === 'interstitial' || embedParams.adMode === 'both',
      rewardedEnabled:
        embedParams.adMode === 'rewarded' || embedParams.adMode === 'both',
    };
  }, [embedParams, monetization]);

  // Persist local cache changes
  useEffect(() => {
    saveTenants(tenants);
  }, [tenants]);

  useEffect(() => {
    savePartnerApplications(partnerApplications);
  }, [partnerApplications]);

  useEffect(() => {
    saveGlobalGames(globalGames);
  }, [globalGames]);

  useEffect(() => {
    saveInvoices(invoices);
  }, [invoices]);

  useEffect(() => {
    saveEvents(liveEvents);
  }, [liveEvents]);

  useEffect(() => {
    saveManagedAdmins(managedAdmins);
  }, [managedAdmins]);

  useEffect(() => {
    saveRestrictSensitiveToOwner(restrictSensitiveToOwner);
  }, [restrictSensitiveToOwner]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubAuth = subscribeFirebaseAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  // Real-Time Cloud Firestore Subscription (auth-gated; falls back automatically to Mode Lokal)
  useEffect(() => {
    const unsub = subscribeFirestoreCollections(authUser, authReady, {
      onTenants: (items) => setTenants(items),
      onApplications: (items) => setPartnerApplications(items),
      onGames: (items) => setGlobalGames(items),
      onInvoices: (items) => setInvoices(items),
      onEvents: (items) => setLiveEvents(items),
      onManagedAdmins: (items) => setManagedAdmins(items),
      onStatusChange: (status) => {
        setDbMode(status.mode);
        setIsCloudAdmin(status.isAdmin);
        setDbStatusMessage(status.message);
        setLastSyncAt(status.lastSyncAt);
      },
    });
    return () => unsub();
  }, [authUser, authReady, firebaseReconnectKey]);

  // Real-Time Live Stream Simulator (ticks every 2.5s when active in Admin Mode)
  useEffect(() => {
    if (embedParams.isEmbed || !isLiveStream) return;

    const timer = window.setInterval(() => {
      const activeList = tenants.filter((t) => t.status === 'Aktif');
      if (activeList.length === 0) return;

      const pickTenant = activeList[Math.floor(Math.random() * activeList.length)];
      const pool = pickTenant.allowedGames.length > 0 ? pickTenant.allowedGames : ['greedy-box' as GameSlug];
      const pickSlug = pool[Math.floor(Math.random() * pool.length)];
      const gMeta = GAMES_CATALOG.find((g) => g.slug === pickSlug) || GAMES_CATALOG[0];

      const eventRoll = Math.random();
      let eventType: AdminLiveEvent['eventType'] = 'GAME_OVER';
      let detail = 'Putaran selesai';
      let valueLabel = `Skor ${120 + Math.floor(Math.random() * 880)}`;

      if (eventRoll < 0.35 && gMeta.category === 'Slot & Lucky') {
        eventType = 'BALANCE_CHANGED';
        const winCoins = [50, 125, 250, 500, 750][Math.floor(Math.random() * 5)];
        detail = 'Pembayaran kombinasi payline';
        valueLabel = `+${winCoins} Koin`;
      } else if (eventRoll < 0.6) {
        eventType = 'GAME_STARTED';
        detail = 'Sesi baru dimulai oleh pemain';
        valueLabel = 'Aktif';
      } else if (eventRoll < 0.78) {
        eventType = 'SCORE_CHANGED';
        detail = 'Pembaruan skor langsung';
        valueLabel = `Skor ${200 + Math.floor(Math.random() * 600)}`;
      } else if (eventRoll < 0.9) {
        eventType = 'AD_REQUESTED';
        detail = 'Permintaan hook Rewarded Ad';
        valueLabel = '+150 Koin';
      }

      const newEvt: AdminLiveEvent = {
        id: `evt_live_${Date.now()}_${Math.random()}`,
        timestamp: new Date().toISOString(),
        tenantId: pickTenant.id,
        tenantName: pickTenant.name,
        appId: pickTenant.appId,
        gameSlug: gMeta.slug,
        gameTitle: gMeta.title,
        eventType,
        detail,
        valueLabel,
      };

      setLiveEvents((prev) => [newEvt, ...prev.slice(0, 59)]);

      // Update tenant live counters slightly
      setTenants((prev) =>
        prev.map((t) => {
          if (t.id !== pickTenant.id) return t;
          const deltaUser = Math.floor(Math.random() * 5) - 2;
          return {
            ...t,
            activeUsers: Math.max(12, t.activeUsers + deltaUser),
            totalSessions: t.totalSessions + 1,
            totalCoinsVolume: t.totalCoinsVolume + (gMeta.category === 'Slot & Lucky' ? 50 : 15),
          };
        })
      );

      setGlobalGames((prev) => {
        const cur = prev[gMeta.slug];
        if (!cur) return prev;
        return {
          ...prev,
          [gMeta.slug]: {
            ...cur,
            totalPlays: cur.totalPlays + 1,
            totalCoinsVolume: cur.totalCoinsVolume + (gMeta.category === 'Slot & Lucky' ? 50 : 15),
          },
        };
      });

      if (Math.random() < 0.35) {
        setNewUsersToday((n) => n + 1);
      }

      // Update trend chart point
      const nowLabel = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const totalActiveNow = activeList.reduce((s, x) => s + x.activeUsers, 0);
      setTrendData((prev) => [
        ...prev.slice(1),
        {
          label: nowLabel,
          activeUsers: Math.max(50, totalActiveNow + Math.floor(Math.random() * 16) - 8),
          sessions: 145 + Math.floor(Math.random() * 35),
          revenueK: 32500 + Math.floor(Math.random() * 400),
        },
      ]);
    }, 2600);

    return () => clearInterval(timer);
  }, [embedParams.isEmbed, isLiveStream, tenants]);

  // Emit CONSOLE_READY & EMBED_RESIZE on mount
  useEffect(() => {
    emitConsoleEvent(
      'CONSOLE_READY',
      {
        version: '2.0.0',
        mode: embedParams.mode,
        locale: embedParams.locale,
        available_games: allowedEmbedSlugs.length,
        tenant_status: embeddedTenant?.status || 'Aktif',
      },
      embedParams.partnerId
    );
  }, [embedParams, allowedEmbedSlugs.length, embeddedTenant?.status]);

  // Inbound postMessage handler (for Embed Mode)
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const msg = ev.data;
      if (!msg || msg.target !== 'MINIGAME_CONSOL_BY_DEE') return;

      if (msg.command === 'SET_PLAYER_SESSION' && msg.payload) {
        if (typeof msg.payload.virtual_balance === 'number') {
          const synced = setStoredBalance(msg.payload.virtual_balance);
          setBalance(synced);
          emitConsoleEvent(
            'BALANCE_CHANGED',
            {
              virtual_balance: synced,
              delta: 0,
              reason: 'SET_PLAYER_SESSION',
              player_id: msg.payload.player_id || null,
            },
            embedParams.partnerId
          );
        }
      } else if (msg.command === 'UPDATE_BALANCE' && msg.payload) {
        if (typeof msg.payload.virtual_balance === 'number') {
          const synced = setStoredBalance(msg.payload.virtual_balance);
          setBalance(synced);
          emitConsoleEvent(
            'BALANCE_CHANGED',
            { virtual_balance: synced, delta: 0, reason: 'HOST_SYNC' },
            embedParams.partnerId
          );
        }
      } else if (msg.command === 'OPEN_GAME' && msg.payload?.game_slug) {
        const slug = msg.payload.game_slug as GameSlug;
        if (allowedEmbedSlugs.includes(slug)) {
          const found = GAMES_CATALOG.find((g) => g.slug === slug);
          if (found) setActiveGame(found);
        }
      } else if (msg.command === 'CLOSE_GAME') {
        setActiveGame(null);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [allowedEmbedSlugs, embedParams.partnerId]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setIsMuted(nextMuted);
  }, []);

  const handleBalanceChange = useCallback(
    (newBalance: number, delta: number, reason: string) => {
      const saved = setStoredBalance(newBalance);
      setBalance(saved);
      emitConsoleEvent(
        'BALANCE_CHANGED',
        { virtual_balance: saved, delta, reason },
        embedParams.partnerId
      );
    },
    [embedParams.partnerId]
  );

  const handleTopUpBonus = useCallback(() => {
    soundEngine.playCoin();
    handleBalanceChange(balance + 500, 500, 'Bonus Koin Harian');
  }, [balance, handleBalanceChange]);

  const handleTriggerAdRequest = useCallback(
    (adType: 'interstitial' | 'rewarded') => {
      emitConsoleEvent(
        'AD_REQUESTED',
        {
          ad_type: adType,
          partner_id: embedParams.partnerId,
          reward_coins: adType === 'rewarded' ? effectiveMonetization.rewardedCoinBonus : 0,
        },
        embedParams.partnerId
      );
    },
    [embedParams.partnerId, effectiveMonetization.rewardedCoinBonus]
  );

  // Admin handlers (persist to localStorage + Firestore when authenticated & authorized)
  const appendAdminEvent = useCallback(
    (evt: AdminLiveEvent, persistCloud = true) => {
      setLiveEvents((prev) => [evt, ...prev.slice(0, 59)]);
      if (persistCloud && authUser && isCloudAdmin) {
        void pushEventToFirestore(evt);
      }
    },
    [authUser, isCloudAdmin]
  );

  const handleAddTenant = (tenant: TenantApp) => {
    if (!effectivePermissions.manageTenants) return;
    setTenants((prev) => [tenant, ...prev]);
    if (authUser && isCloudAdmin) {
      void syncTenantToFirestore(tenant);
    }
    appendAdminEvent({
      id: `evt_sub_${Date.now()}`,
      timestamp: new Date().toISOString(),
      tenantId: tenant.id,
      tenantName: tenant.name,
      appId: tenant.appId,
      gameSlug: 'system',
      gameTitle: 'Manajemen Tenant',
      eventType: 'SUBSCRIPTION_EVENT',
      detail: `Penyewa baru didaftarkan (${tenant.packagePlan})`,
      valueLabel: tenant.status,
    });
  };

  const handleUpdateTenant = (updated: TenantApp) => {
    if (!effectivePermissions.manageTenants) return;
    setTenants((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (authUser && isCloudAdmin) {
      void syncTenantToFirestore(updated);
    }
    appendAdminEvent({
      id: `evt_upd_${Date.now()}`,
      timestamp: new Date().toISOString(),
      tenantId: updated.id,
      tenantName: updated.name,
      appId: updated.appId,
      gameSlug: 'system',
      gameTitle: 'Konfigurasi Tenant',
      eventType: 'SUBSCRIPTION_EVENT',
      detail: `Konfigurasi & hak akses (${updated.allowedGames.length} game) diperbarui`,
      valueLabel: updated.status,
    });
  };

  const handleToggleSuspend = (tenantId: string) => {
    if (!effectivePermissions.manageTenants) return;
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== tenantId) return t;
        const nextStatus = t.status === 'Suspended' ? 'Aktif' : 'Suspended';
        const updatedTenant: TenantApp = {
          ...t,
          status: nextStatus,
          activeUsers: nextStatus === 'Suspended' ? 0 : Math.max(24, t.activeUsers),
        };
        if (authUser && isCloudAdmin) {
          void syncTenantToFirestore(updatedTenant);
        }
        appendAdminEvent({
          id: `evt_susp_${Date.now()}`,
          timestamp: new Date().toISOString(),
          tenantId: t.id,
          tenantName: t.name,
          appId: t.appId,
          gameSlug: 'system',
          gameTitle: 'Kontrol Akses Embed',
          eventType: 'SUBSCRIPTION_EVENT',
          detail:
            nextStatus === 'Suspended'
              ? 'Akses embed ditangguhkan admin'
              : 'Akses embed diaktifkan kembali',
          valueLabel: nextStatus,
        });
        return updatedTenant;
      })
    );
  };

  const handleRotateKey = (tenantId: string) => {
    if (!effectivePermissions.manageTenants) return;
    const newKey = generateEmbedKey();
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== tenantId) return t;
        const updatedTenant: TenantApp = { ...t, embedKey: newKey };
        if (authUser && isCloudAdmin) {
          void syncTenantToFirestore(updatedTenant);
        }
        appendAdminEvent({
          id: `evt_key_${Date.now()}`,
          timestamp: new Date().toISOString(),
          tenantId: t.id,
          tenantName: t.name,
          appId: t.appId,
          gameSlug: 'system',
          gameTitle: 'Keamanan SDK',
          eventType: 'SUBSCRIPTION_EVENT',
          detail: 'API / Embed Key diputar (rotated)',
          valueLabel: newKey.slice(0, 12) + '...',
        });
        return updatedTenant;
      })
    );
  };

  const handleSubmitPartnerApplication = (
    payload: Omit<
      PartnerApplication,
      | 'id'
      | 'status'
      | 'submittedAt'
      | 'reviewedAt'
      | 'issuedAppId'
      | 'issuedEmbedKey'
      | 'issuedTenantId'
    >
  ) => {
    const newApp: PartnerApplication = {
      ...payload,
      id: `appreq_${Date.now()}`,
      status: 'Menunggu Review',
      submittedAt: new Date().toISOString(),
      reviewedAt: null,
      submittedByUid: authUser?.uid || 'local_partner',
    };
    setPartnerApplications((prev) => [newApp, ...prev]);
    if (authUser) {
      void syncApplicationToFirestore(newApp, true);
    }
    appendAdminEvent({
      id: `evt_onb_${Date.now()}`,
      timestamp: new Date().toISOString(),
      tenantId: newApp.id,
      tenantName: newApp.appName,
      appId: 'onboarding',
      gameSlug: 'system',
      gameTitle: 'Pendaftaran Mitra',
      eventType: 'SUBSCRIPTION_EVENT',
      detail: `Pengajuan baru dari ${newApp.company} (${newApp.requestedPlan})`,
      valueLabel: 'Menunggu Review',
    });
  };

  const handleApprovePartnerApplication = (applicationId: string) => {
    if (!effectivePermissions.manageOnboarding) return;
    const target = partnerApplications.find((a) => a.id === applicationId);
    if (!target || target.status !== 'Menunggu Review') return;

    const issuedAppId = generateAppId(target.appName);
    const issuedEmbedKey = generateEmbedKey();
    const newTenantId = `ten_${Date.now()}`;
    const planFee = PLAN_DEFAULTS[target.requestedPlan].feeIdr;

    const newTenant: TenantApp = {
      id: newTenantId,
      name: target.appName,
      company: target.company,
      appId: issuedAppId,
      embedKey: issuedEmbedKey,
      packagePlan: target.requestedPlan,
      monthlyFeeIdr: planFee,
      revSharePct: target.requestedRevSharePct,
      status: 'Aktif',
      domain: target.domain,
      packageName: target.packageName,
      callbackUrl: target.callbackUrl,
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      allowedGames: target.selectedGames,
      activeUsers: 18,
      totalSessions: 0,
      totalCoinsVolume: 0,
      monthlyRevenueIdr: planFee,
    };

    const updatedApp: PartnerApplication = {
      ...target,
      status: 'Disetujui',
      reviewedAt: new Date().toISOString(),
      issuedAppId,
      issuedEmbedKey,
      issuedTenantId: newTenantId,
    };

    setPartnerApplications((prev) => prev.map((a) => (a.id === applicationId ? updatedApp : a)));
    setTenants((prev) => [newTenant, ...prev]);
    if (authUser && isCloudAdmin) {
      void syncApplicationToFirestore(updatedApp, false);
      void syncTenantToFirestore(newTenant);
    }

    appendAdminEvent({
      id: `evt_appr_${Date.now()}`,
      timestamp: new Date().toISOString(),
      tenantId: newTenant.id,
      tenantName: newTenant.name,
      appId: newTenant.appId,
      gameSlug: 'system',
      gameTitle: 'Aktivasi Mitra',
      eventType: 'SUBSCRIPTION_EVENT',
      detail: `Pengajuan disetujui & kredensial ${issuedAppId} diterbitkan`,
      valueLabel: 'Aktif',
    });
  };

  const handleRejectPartnerApplication = (applicationId: string) => {
    if (!effectivePermissions.manageOnboarding) return;
    const target = partnerApplications.find((a) => a.id === applicationId);
    if (!target || target.status !== 'Menunggu Review') return;

    const updatedApp: PartnerApplication = {
      ...target,
      status: 'Ditolak',
      reviewedAt: new Date().toISOString(),
    };
    setPartnerApplications((prev) => prev.map((a) => (a.id === applicationId ? updatedApp : a)));
    if (authUser && isCloudAdmin) {
      void syncApplicationToFirestore(updatedApp, false);
    }
    appendAdminEvent({
      id: `evt_rej_${Date.now()}`,
      timestamp: new Date().toISOString(),
      tenantId: target.id,
      tenantName: target.appName,
      appId: 'onboarding',
      gameSlug: 'system',
      gameTitle: 'Pendaftaran Mitra',
      eventType: 'SUBSCRIPTION_EVENT',
      detail: `Pengajuan mitra ${target.company} ditolak admin`,
      valueLabel: 'Ditolak',
    });
  };

  const handleToggleGlobalGame = (slug: GameSlug) => {
    if (!effectivePermissions.manageGames) return;
    setGlobalGames((prev) => {
      const cur = prev[slug];
      const updated = { ...cur, enabled: !cur?.enabled };
      if (authUser && isCloudAdmin) {
        void syncGameStatToFirestore(slug, updated);
      }
      return {
        ...prev,
        [slug]: updated,
      };
    });
  };

  const handleToggleInvoiceStatus = (invoiceId: string) => {
    if (!effectivePermissions.manageBilling) return;
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextStatus = inv.status === 'Lunas' ? 'Menunggu' : 'Lunas';
        const updatedInv: TenantInvoice = {
          ...inv,
          status: nextStatus,
          paidAt: nextStatus === 'Lunas' ? new Date().toISOString().slice(0, 10) : null,
        };
        if (authUser && isCloudAdmin) {
          void syncInvoiceToFirestore(updatedInv);
        }
        return updatedInv;
      })
    );
  };

  const handleCreateInvoice = (invoice: TenantInvoice) => {
    if (!effectivePermissions.manageBilling) return;
    setInvoices((prev) => [invoice, ...prev]);
    if (authUser && isCloudAdmin) {
      void syncInvoiceToFirestore(invoice);
    }
    appendAdminEvent({
      id: `evt_inv_${Date.now()}`,
      timestamp: new Date().toISOString(),
      tenantId: invoice.tenantId,
      tenantName: invoice.tenantName,
      appId: 'billing',
      gameSlug: 'system',
      gameTitle: 'Keuangan & Invoice',
      eventType: 'SUBSCRIPTION_EVENT',
      detail: `Invoice ${invoice.invoiceNumber} diterbitkan (${invoice.period})`,
      valueLabel: invoice.status,
    });
  };

  const handleUpdateTenantTariff = (tenantId: string, monthlyFeeIdr: number, revSharePct: number) => {
    if (!effectivePermissions.manageBilling) return;
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== tenantId) return t;
        const updatedTenant: TenantApp = {
          ...t,
          monthlyFeeIdr,
          revSharePct,
          monthlyRevenueIdr: Math.max(monthlyFeeIdr, t.monthlyRevenueIdr),
        };
        if (authUser && isCloudAdmin) {
          void syncTenantToFirestore(updatedTenant);
        }
        return updatedTenant;
      })
    );
  };

  const handleAddManagedAdmin = (admin: ManagedAdminUser) => {
    setManagedAdmins((prev) => [...prev, admin]);
    if (authUser && isCloudAdmin) {
      void syncManagedAdminToFirestore(admin);
    }
    appendAdminEvent({
      id: `evt_adm_add_${Date.now()}`,
      timestamp: new Date().toISOString(),
      tenantId: 'admin_rbac',
      tenantName: admin.name,
      appId: 'cloud_admin',
      gameSlug: 'system',
      gameTitle: 'Manajemen Admin',
      eventType: 'SUBSCRIPTION_EVENT',
      detail: `Admin baru ditambahkan (${admin.role})`,
      valueLabel: admin.active ? 'Aktif' : 'Nonaktif',
    });
  };

  const handleToggleAdminActive = (adminId: string) => {
    setManagedAdmins((prev) =>
      prev.map((adm) => {
        if (adm.id !== adminId || adm.isOwner) return adm;
        const updated = { ...adm, active: !adm.active };
        if (authUser && isCloudAdmin) {
          void syncManagedAdminToFirestore(updated);
        }
        return updated;
      })
    );
  };

  const handleUpdateAdminPermission = (
    adminId: string,
    key: keyof AdminPermissions,
    value: boolean
  ) => {
    setManagedAdmins((prev) =>
      prev.map((adm) => {
        if (adm.id !== adminId || adm.isOwner) return adm;
        const updated: ManagedAdminUser = {
          ...adm,
          permissions: {
            ...adm.permissions,
            [key]: value,
          },
        };
        if (authUser && isCloudAdmin) {
          void syncManagedAdminToFirestore(updated);
        }
        return updated;
      })
    );
  };

  const handleDeleteManagedAdmin = (adminId: string) => {
    const target = managedAdmins.find((a) => a.id === adminId);
    if (!target || target.isOwner) return;
    setManagedAdmins((prev) => prev.filter((a) => a.id !== adminId));
    if (activeAdminId === adminId) {
      setActiveAdminId('adm_owner_dee');
    }
    if (authUser && isCloudAdmin) {
      void deleteManagedAdminFromFirestore(adminId);
    }
    appendAdminEvent({
      id: `evt_adm_del_${Date.now()}`,
      timestamp: new Date().toISOString(),
      tenantId: 'admin_rbac',
      tenantName: target.name,
      appId: 'cloud_admin',
      gameSlug: 'system',
      gameTitle: 'Manajemen Admin',
      eventType: 'SUBSCRIPTION_EVENT',
      detail: `Admin ${target.email} dihapus oleh pemilik`,
      valueLabel: 'Dihapus',
    });
  };

  const handleSelectSimulatedAdmin = (adminId: string) => {
    const found = managedAdmins.find((a) => a.id === adminId);
    if (!found) return;
    setActiveAdminId(found.id);
    setAdminRole(found.role);
  };

  const handleResetDemo = () => {
    if (!canResetDemo) return;
    const fresh = resetAllAdminDemoData();
    setTenants(fresh.tenants);
    setPartnerApplications(fresh.applications);
    setGlobalGames(fresh.games);
    setInvoices(fresh.invoices);
    setLiveEvents(fresh.events);
    setManagedAdmins(fresh.managedAdmins);
    setActiveAdminId('adm_owner_dee');
    setTrendData(buildInitialTrend());
    setNewUsersToday(348);
    if (authUser && isCloudAdmin) {
      void seedFirestoreIfEmpty(true);
    }
  };

  // =========================================================
  // EMBED MODE (used by external partner apps & Sandbox Tester)
  // =========================================================
  if (embedParams.isEmbed) {
    if (embeddedTenant && embeddedTenant.status === 'Suspended') {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl border border-rose-500/30 bg-slate-900 p-8 space-y-3">
            <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
            <h1 className="text-xl font-bold text-white">Akses Konsol Ditangguhkan</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Layanan embed untuk tenant <strong>{embeddedTenant.name}</strong> (<code className="text-rose-300">{embeddedTenant.appId}</code>) sedang berstatus <strong>Suspended</strong>. Hubungi administrator MiniGame Consol By DEE atau aktifkan kembali melalui Admin Cloud Console.
            </p>
          </div>
        </div>
      );
    }

    if (embedParams.mode === 'single_game' && activeGame) {
      return (
        <GamePlayerModal
          game={activeGame}
          balance={balance}
          highScore={highScores[activeGame.slug] || 0}
          isMuted={isMuted}
          isFullscreen={isFullscreen}
          monetization={effectiveMonetization}
          standaloneSingleEmbed
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onClose={() => {}}
          onGameStart={() =>
            emitConsoleEvent(
              'GAME_STARTED',
              { game_slug: activeGame.slug, title: activeGame.title },
              embedParams.partnerId
            )
          }
          onScoreChange={(score) =>
            emitConsoleEvent(
              'SCORE_CHANGED',
              {
                game_slug: activeGame.slug,
                score,
                high_score: Math.max(highScores[activeGame.slug] || 0, score),
              },
              embedParams.partnerId
            )
          }
          onGameOver={(finalScore, earnedCoins = 0) => {
            const res = updateHighScoreIfBetter(activeGame.slug, finalScore);
            setHighScores(res.highScores);
            emitConsoleEvent(
              'GAME_OVER',
              {
                game_slug: activeGame.slug,
                final_score: finalScore,
                earned_coins: earnedCoins,
                is_new_record: res.isNewRecord,
              },
              embedParams.partnerId
            );
          }}
          onBalanceChange={handleBalanceChange}
          onTriggerAdRequest={handleTriggerAdRequest}
        />
      );
    }

    const themeWrapper =
      embedParams.theme === 'light'
        ? 'min-h-screen bg-slate-100 text-slate-900'
        : embedParams.theme === 'neon'
          ? 'min-h-screen bg-[#060814] text-slate-100'
          : 'min-h-screen bg-[#0B0F17] text-slate-100';

    return (
      <div className={themeWrapper}>
        <main className="max-w-6xl mx-auto px-4 py-5">
          <ConsoleLauncher
            highScores={highScores}
            balance={balance}
            isMuted={isMuted}
            isFullscreen={isFullscreen}
            isEmbedView
            allowedSlugs={allowedEmbedSlugs}
            onSelectGame={(g) => {
              soundEngine.playClick();
              setActiveGame(g);
            }}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onTopUpBonus={handleTopUpBonus}
          />
        </main>

        {activeGame && (
          <GamePlayerModal
            game={activeGame}
            balance={balance}
            highScore={highScores[activeGame.slug] || 0}
            isMuted={isMuted}
            isFullscreen={isFullscreen}
            monetization={effectiveMonetization}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onClose={() => setActiveGame(null)}
            onGameStart={() =>
              emitConsoleEvent(
                'GAME_STARTED',
                { game_slug: activeGame.slug, title: activeGame.title },
                embedParams.partnerId
              )
            }
            onScoreChange={(score) =>
              emitConsoleEvent(
                'SCORE_CHANGED',
                {
                  game_slug: activeGame.slug,
                  score,
                  high_score: Math.max(highScores[activeGame.slug] || 0, score),
                },
                embedParams.partnerId
              )
            }
            onGameOver={(finalScore, earnedCoins = 0) => {
              const res = updateHighScoreIfBetter(activeGame.slug, finalScore);
              setHighScores(res.highScores);
              emitConsoleEvent(
                'GAME_OVER',
                {
                  game_slug: activeGame.slug,
                  final_score: finalScore,
                  earned_coins: earnedCoins,
                  is_new_record: res.isNewRecord,
                },
                embedParams.partnerId
              );
            }}
            onBalanceChange={handleBalanceChange}
            onTriggerAdRequest={handleTriggerAdRequest}
          />
        )}
      </div>
    );
  }

  // =========================================================
  // ADMIN CLOUD CONSOLE SHELL (Topbar + Fixed Bottom Dock Bar)
  // =========================================================
  const pendingApplicationsCount = partnerApplications.filter(
    (a) => a.status === 'Menunggu Review'
  ).length;
  const activeTenantsCount = tenants.filter((t) => t.status === 'Aktif').length;
  const isProfileEcosystem =
    activeTab === 'profile' ||
    activeTab === 'tenants' ||
    activeTab === 'onboarding' ||
    activeTab === 'analytics' ||
    activeTab === 'sdk' ||
    activeTab === 'firebase';

  return (
    <div className="min-h-screen bg-[#141824] text-slate-200 flex flex-col">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 border-b border-[#333E59] bg-[#1B2130]/90 backdrop-blur-md">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="font-display text-sm sm:text-base font-extrabold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              MiniGame Consol By DEE
            </button>
            <span className="hidden md:inline text-slate-600">/</span>
            <span className="hidden md:inline text-xs font-semibold text-amber-400 truncate">
              {TAB_TITLES[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Google Sign-In Trigger */}
            {authReady && !authUser && (
              <button
                type="button"
                onClick={() => {
                  void signInWithGooglePopup().catch(() => {
                    setActiveTab('firebase');
                  });
                }}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk Google</span>
              </button>
            )}

            {/* Database Connection Status Indicator */}
            <button
              type="button"
              onClick={() => setActiveTab('firebase')}
              title={dbStatusMessage}
              className={`hidden md:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                dbMode === 'firestore'
                  ? 'text-teal-300 bg-teal-500/15 border-teal-500/30 hover:bg-teal-500/25'
                  : 'text-amber-300 bg-amber-500/15 border-amber-500/30 hover:bg-amber-500/25'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{dbMode === 'firestore' ? 'Firestore Live' : 'Mode Lokal'}</span>
            </button>

            {/* Live Stream Toggle */}
            <button
              type="button"
              onClick={() => setIsLiveStream((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isLiveStream
                  ? 'bg-teal-500 hover:bg-teal-400 text-slate-950 border-teal-500 font-bold'
                  : 'bg-[#232A3D] hover:bg-[#2A3248] text-slate-200 border-[#333E59]'
              }`}
              title="Jeda atau lanjutkan stream statistik real-time"
            >
              {isLiveStream ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Live: Aktif</span>
                  <span className="sm:hidden">Live</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span className="hidden sm:inline">Live: Dijeda</span>
                  <span className="sm:hidden">Jeda</span>
                </>
              )}
            </button>

            {/* Admin Role Switcher (Desktop) */}
            <div className="relative hidden lg:block">
              <select
                value={adminRole}
                onChange={(e) => setAdminRole(e.target.value as AdminRole)}
                className="appearance-none pl-3 pr-7 py-1.5 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] text-xs font-semibold text-slate-100 cursor-pointer focus:outline-none focus:border-amber-500"
                aria-label="Pilih Peran Admin"
              >
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area with safe bottom padding so content never gets covered by bottom bar */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 pt-5 pb-28 space-y-5">
        {/* Active Simulated Operator Banner when testing non-owner admin permissions */}
        {!activeOperator?.isOwner && (
          <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-200">
            <span>
              Mode Simulasi Admin: <strong>{activeOperator?.name}</strong> ({activeOperator?.role}) · Status:{' '}
              <strong className={activeOperator?.active ? 'text-teal-300' : 'text-rose-300'}>
                {activeOperator?.active ? 'Aktif' : 'Nonaktif (Semua kontrol dikunci)'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => handleSelectSimulatedAdmin('adm_owner_dee')}
              className="font-semibold text-amber-300 hover:text-amber-200 underline cursor-pointer"
            >
              Kembali ke Pemilik Utama
            </button>
          </div>
        )}

        {/* Contextual Sub-Navigation inside Profil Admin Ecosystem */}
        {isProfileEcosystem && (
          <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-1.5 flex items-center gap-1 overflow-x-auto">
            {PROFILE_SUB_TABS.map((sub) => {
              const Icon = sub.icon;
              const active = activeTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveTab(sub.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:bg-[#2A3248] hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{sub.label}</span>
                  {sub.id === 'onboarding' && pendingApplicationsCount > 0 && (
                    <span
                      className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                        active ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {pendingApplicationsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'overview' && (
          <DashboardOverview
            tenants={tenants}
            events={liveEvents}
            trendData={trendData}
            isLive={isLiveStream}
            newUsersToday={newUsersToday}
            newUsersYesterday={newUsersYesterday}
            canManageTenants={effectivePermissions.manageTenants}
            onNavigate={(tab) => setActiveTab(tab)}
            onQuickAddTenant={() => {
              setActiveTab('tenants');
              if (effectivePermissions.manageTenants) {
                setOpenAddTenantSignal((n) => n + 1);
              }
            }}
          />
        )}

        {activeTab === 'games' && (
          <GameCatalogAdmin
            globalGames={globalGames}
            highScores={highScores}
            canManageGames={effectivePermissions.manageGames}
            onToggleGlobalGame={handleToggleGlobalGame}
            onPlayTestGame={(game) => {
              soundEngine.playClick();
              setActiveGame(game);
            }}
          />
        )}

        {activeTab === 'finance' && (
          <FinanceBillingView
            tenants={tenants}
            invoices={invoices}
            canManageBilling={effectivePermissions.manageBilling}
            onToggleInvoiceStatus={handleToggleInvoiceStatus}
            onCreateInvoice={handleCreateInvoice}
            onUpdateTenantTariff={handleUpdateTenantTariff}
          />
        )}

        {activeTab === 'profile' && (
          <AdminProfileHub
            authUser={authUser}
            authReady={authReady}
            isCloudAdmin={isCloudAdmin}
            adminRole={adminRole}
            isLiveStream={isLiveStream}
            dbMode={dbMode}
            dbStatusMessage={dbStatusMessage}
            lastSyncAt={lastSyncAt}
            managedAdmins={managedAdmins}
            activeAdminId={activeOperator?.id || 'adm_owner_dee'}
            restrictSensitiveToOwner={restrictSensitiveToOwner}
            effectivePermissions={effectivePermissions}
            canResetDemo={canResetDemo}
            counts={{
              tenants: tenants.length,
              activeTenants: activeTenantsCount,
              pendingApplications: pendingApplicationsCount,
              totalApplications: partnerApplications.length,
              gamesCount: Object.keys(globalGames).length,
              invoicesCount: invoices.length,
            }}
            onChangeRole={setAdminRole}
            onToggleLiveStream={() => setIsLiveStream((v) => !v)}
            onResetDemo={handleResetDemo}
            onNavigate={(tab) => setActiveTab(tab)}
            onReconnectFirestore={() => setFirebaseReconnectKey((k) => k + 1)}
            onSelectSimulatedAdmin={handleSelectSimulatedAdmin}
            onAddManagedAdmin={handleAddManagedAdmin}
            onToggleAdminActive={handleToggleAdminActive}
            onUpdateAdminPermission={handleUpdateAdminPermission}
            onDeleteManagedAdmin={handleDeleteManagedAdmin}
            onToggleRestrictSensitive={setRestrictSensitiveToOwner}
          />
        )}

        {activeTab === 'tenants' && (
          <TenantManager
            tenants={tenants}
            openAddSignal={openAddTenantSignal}
            canManageTenants={effectivePermissions.manageTenants}
            onAddTenant={handleAddTenant}
            onUpdateTenant={handleUpdateTenant}
            onToggleSuspend={handleToggleSuspend}
            onRotateKey={handleRotateKey}
          />
        )}

        {activeTab === 'onboarding' && (
          <PartnerOnboardingView
            applications={partnerApplications}
            canManageOnboarding={effectivePermissions.manageOnboarding}
            onSubmitApplication={handleSubmitPartnerApplication}
            onApproveApplication={handleApprovePartnerApplication}
            onRejectApplication={handleRejectPartnerApplication}
            onOpenSdkForTenant={(tenantId) => {
              setSdkSelectedTenantId(tenantId);
              setActiveTab('sdk');
            }}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsExportView
            tenants={tenants}
            globalGames={globalGames}
            canAccessSdkExport={effectivePermissions.accessSdkExport}
          />
        )}

        {activeTab === 'sdk' && (
          <SdkSandboxAdmin
            tenants={tenants}
            externalTenantId={sdkSelectedTenantId}
            canAccessSdkExport={effectivePermissions.accessSdkExport}
            onForwardTenantEvent={appendAdminEvent}
          />
        )}

        {activeTab === 'firebase' && (
          <FirebaseConfigPanel
            authUser={authUser}
            authReady={authReady}
            isCloudAdmin={isCloudAdmin}
            dbMode={dbMode}
            dbStatusMessage={dbStatusMessage}
            lastSyncAt={lastSyncAt}
            canManageSystem={effectivePermissions.manageSystem}
            counts={{
              tenants: tenants.length,
              applications: partnerApplications.length,
              games: Object.keys(globalGames).length,
              invoices: invoices.length,
              events: liveEvents.length,
              admins: managedAdmins.length,
            }}
            onReconnectFirestore={() => setFirebaseReconnectKey((k) => k + 1)}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Dock (Always Visible & Stationary on Scroll) */}
      <nav
        aria-label="Navigasi Utama"
        className="fixed bottom-0 inset-x-0 z-40 md:bottom-4 md:inset-x-4 md:max-w-3xl md:mx-auto"
      >
        <div className="bg-[#1B2130]/92 backdrop-blur-md border-t md:border border-[#333E59] md:rounded-2xl md:shadow-2xl md:shadow-black/40 px-2 py-1.5 sm:px-3 sm:py-2">
          <div className="grid grid-cols-4 gap-1 sm:gap-2">
            {BOTTOM_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.id === 'profile' ? isProfileEcosystem : activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative min-h-[46px] px-2 py-1.5 rounded-xl flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                      : 'text-slate-300 hover:text-white hover:bg-[#2A3248]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-400'}`}
                  />
                  <span className="hidden sm:inline truncate">{item.label}</span>
                  <span className="sm:hidden truncate max-w-full">{item.shortLabel}</span>
                  {item.id === 'profile' && pendingApplicationsCount > 0 && (
                    <span
                      className={`absolute top-1 right-2 sm:static font-mono text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                        isActive
                          ? 'bg-slate-950/20 text-slate-950'
                          : 'bg-cyan-500/20 text-cyan-300'
                      }`}
                    >
                      {pendingApplicationsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Interactive Game Player Modal for "Uji Mainkan" */}
      {activeGame && (
        <GamePlayerModal
          game={activeGame}
          balance={balance}
          highScore={highScores[activeGame.slug] || 0}
          isMuted={isMuted}
          isFullscreen={isFullscreen}
          monetization={effectiveMonetization}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onClose={() => setActiveGame(null)}
          onGameStart={() => {
            appendAdminEvent({
              id: `evt_admin_play_${Date.now()}`,
              timestamp: new Date().toISOString(),
              tenantId: 'admin_test',
              tenantName: 'Admin Uji Mainkan',
              appId: 'cloud_admin',
              gameSlug: activeGame.slug,
              gameTitle: activeGame.title,
              eventType: 'GAME_STARTED',
              detail: `Uji coba oleh ${adminRole}`,
              valueLabel: 'Sesi Uji',
            });
          }}
          onScoreChange={() => {}}
          onGameOver={(finalScore, earnedCoins = 0) => {
            const res = updateHighScoreIfBetter(activeGame.slug, finalScore);
            setHighScores(res.highScores);
            setGlobalGames((prev) => {
              const cur = prev[activeGame.slug];
              if (!cur) return prev;
              const nextStat: GlobalGameStats = {
                ...cur,
                totalPlays: cur.totalPlays + 1,
                totalCoinsVolume: cur.totalCoinsVolume + Math.max(10, earnedCoins),
              };
              if (authUser && isCloudAdmin) {
                void syncGameStatToFirestore(activeGame.slug, nextStat);
              }
              return {
                ...prev,
                [activeGame.slug]: nextStat,
              };
            });
            appendAdminEvent({
              id: `evt_admin_over_${Date.now()}`,
              timestamp: new Date().toISOString(),
              tenantId: 'admin_test',
              tenantName: 'Admin Uji Mainkan',
              appId: 'cloud_admin',
              gameSlug: activeGame.slug,
              gameTitle: activeGame.title,
              eventType: 'GAME_OVER',
              detail: `Uji coba selesai (${res.isNewRecord ? 'Rekor Baru' : 'Selesai'})`,
              valueLabel: `Skor ${finalScore}`,
            });
          }}
          onBalanceChange={handleBalanceChange}
          onTriggerAdRequest={handleTriggerAdRequest}
        />
      )}
    </div>
  );
}
