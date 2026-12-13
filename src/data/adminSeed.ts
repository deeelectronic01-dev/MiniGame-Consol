import { GAMES_CATALOG } from './gamesCatalog';
import {
  AdminLiveEvent,
  AdminPermissions,
  AdminRole,
  GlobalGameStats,
  LiveTrendPoint,
  ManagedAdminUser,
  PackagePlan,
  PartnerApplication,
  TenantApp,
  TenantInvoice,
} from '../types/admin';
import { GameSlug } from '../types/console';

const ADMIN_TENANTS_KEY = 'dee_cloud_tenants_v2';
const ADMIN_GAMES_KEY = 'dee_cloud_global_games_v2';
const ADMIN_INVOICES_KEY = 'dee_cloud_invoices_v2';
const ADMIN_EVENTS_KEY = 'dee_cloud_events_v2';
const ADMIN_APPLICATIONS_KEY = 'dee_cloud_partner_apps_v2';
const ADMIN_MANAGED_ADMINS_KEY = 'dee_cloud_managed_admins_v1';
const ADMIN_RESTRICT_SENSITIVE_KEY = 'dee_cloud_restrict_sensitive_v1';

const ALL_SLUGS: GameSlug[] = GAMES_CATALOG.map((g) => g.slug);
const VALID_SLUG_SET = new Set<string>(ALL_SLUGS);

export function sanitizeAllowedSlugs(
  slugs: string[] | undefined,
  fallback: GameSlug[] = ['greedy-box', 'greedy-baby', 'greedy-lion', 'gates-of-olympus']
): GameSlug[] {
  if (!Array.isArray(slugs)) return [...fallback];
  const filtered = slugs.filter((s): s is GameSlug => VALID_SLUG_SET.has(s));
  return filtered.length > 0 ? filtered : [...fallback];
}

export const PLAN_DEFAULTS: Record<PackagePlan, { feeIdr: number; revSharePct: number }> = {
  Starter: { feeIdr: 1500000, revSharePct: 20 },
  Growth: { feeIdr: 4500000, revSharePct: 15 },
  Enterprise: { feeIdr: 12000000, revSharePct: 10 },
  'Rev-Share': { feeIdr: 0, revSharePct: 30 },
};

export const SEED_TENANTS: TenantApp[] = [
  {
    id: 'ten_1',
    name: 'NusaPay SuperApp',
    company: 'PT Nusa Finansial Digital',
    appId: 'app_nusapay_01',
    embedKey: 'dee_live_98a4f1c2e7b0',
    packagePlan: 'Enterprise',
    monthlyFeeIdr: 12000000,
    revSharePct: 10,
    status: 'Aktif',
    domain: 'games.nusapay.id',
    packageName: 'id.nusapay.superapp',
    callbackUrl: 'https://api.nusapay.id/webhooks/dee-console',
    expiresAt: '2027-06-30',
    allowedGames: [...ALL_SLUGS],
    activeUsers: 412,
    totalSessions: 48290,
    totalCoinsVolume: 1845200,
    monthlyRevenueIdr: 18450000,
  },
  {
    id: 'ten_2',
    name: 'SuaraKita Voice Party',
    company: 'PT Suara Kita Interaktif',
    appId: 'app_voiceparty_01',
    embedKey: 'dee_live_45b7d2e911a3',
    packagePlan: 'Growth',
    monthlyFeeIdr: 4500000,
    revSharePct: 15,
    status: 'Aktif',
    domain: 'party.suarakita.id',
    packageName: 'id.suarakita.voiceparty',
    callbackUrl: 'https://hooks.suarakita.id/minigame-events',
    expiresAt: '2027-02-15',
    allowedGames: [
      'greedy-box',
      'greedy-baby',
      'greedy-lion',
      'gates-of-olympus',
      'starlight-princess',
      'roulette',
      'rocket',
      'tembak-ikan',
    ],
    activeUsers: 245,
    totalSessions: 26430,
    totalCoinsVolume: 1120400,
    monthlyRevenueIdr: 8240000,
  },
  {
    id: 'ten_3',
    name: 'BintangMall Arcade',
    company: 'CV Bintang Niaga Sejahtera',
    appId: 'app_bintangmall_03',
    embedKey: 'dee_live_77c1a8d409f2',
    packagePlan: 'Rev-Share',
    monthlyFeeIdr: 0,
    revSharePct: 30,
    status: 'Masa Tenggang',
    domain: 'arcade.bintangmall.co.id',
    packageName: 'id.bintangmall.shop',
    callbackUrl: 'https://bintangmall.co.id/api/dee-callback',
    expiresAt: '2026-12-20',
    allowedGames: [
      'greedy-box',
      'greedy-lion',
      'mahjong-ways',
      'mahjong-ways-2',
      'tembak-ikan',
      'sweet-bonanza',
    ],
    activeUsers: 64,
    totalSessions: 9820,
    totalCoinsVolume: 412000,
    monthlyRevenueIdr: 3680000,
  },
  {
    id: 'ten_4',
    name: 'KreditCepat Rewards',
    company: 'PT Solusi Kredit Digital',
    appId: 'app_kreditcepat_04',
    embedKey: 'dee_live_31e9c5b204d8',
    packagePlan: 'Starter',
    monthlyFeeIdr: 1500000,
    revSharePct: 20,
    status: 'Aktif',
    domain: 'reward.kreditcepat.id',
    packageName: 'id.kreditcepat.mobile',
    callbackUrl: 'https://api.kreditcepat.id/v1/game-hook',
    expiresAt: '2027-01-31',
    allowedGames: ['greedy-baby', 'rocket', 'aztec-gems', 'lucky-neko', 'roulette'],
    activeUsers: 89,
    totalSessions: 12150,
    totalCoinsVolume: 315800,
    monthlyRevenueIdr: 2450000,
  },
  {
    id: 'ten_5',
    name: 'PortalGame Lokal',
    company: 'Studio Hiburan Mandiri',
    appId: 'app_portallokal_05',
    embedKey: 'dee_live_19f2e6a873c1',
    packagePlan: 'Starter',
    monthlyFeeIdr: 1500000,
    revSharePct: 20,
    status: 'Suspended',
    domain: 'play.portallokal.net',
    packageName: 'net.portallokal.web',
    callbackUrl: 'https://portallokal.net/callback',
    expiresAt: '2026-11-30',
    allowedGames: ['tembak-ikan', 'rocket', 'wild-bandito', 'greedy-box'],
    activeUsers: 0,
    totalSessions: 4120,
    totalCoinsVolume: 98500,
    monthlyRevenueIdr: 1500000,
  },
];

export function buildSeedGlobalGames(): Record<GameSlug, GlobalGameStats> {
  const map = {} as Record<GameSlug, GlobalGameStats>;
  GAMES_CATALOG.forEach((g, idx) => {
    const basePlays =
      g.slug === 'gates-of-olympus'
        ? 21420
        : g.slug === 'greedy-baby'
          ? 18850
          : g.slug === 'mahjong-ways-2'
            ? 16940
            : g.slug === 'greedy-box'
              ? 15210
              : Math.max(1800, 3200 + (GAMES_CATALOG.length - idx) * 280);
    map[g.slug] = {
      enabled: true,
      totalPlays: basePlays,
      avgDurationSec: 110 + (idx % 5) * 24,
      totalCoinsVolume: basePlays * (g.category === 'Slot & Lucky' || g.category === 'Greedy & Party' ? 145 : 65),
      conversionRatePct: Number((21.4 + (idx % 6) * 2.1).toFixed(1)),
    };
  });
  return map;
}

export const SEED_INVOICES: TenantInvoice[] = [
  {
    id: 'inv_1',
    invoiceNumber: 'INV-DEE-2026-1201',
    tenantId: 'ten_1',
    tenantName: 'NusaPay SuperApp',
    period: 'Desember 2026',
    plan: 'Enterprise',
    subscriptionFeeIdr: 12000000,
    revShareIdr: 6450000,
    totalIdr: 18450000,
    status: 'Lunas',
    dueDate: '2026-12-05',
    paidAt: '2026-12-03',
  },
  {
    id: 'inv_2',
    invoiceNumber: 'INV-DEE-2026-1202',
    tenantId: 'ten_2',
    tenantName: 'SuaraKita Voice Party',
    period: 'Desember 2026',
    plan: 'Growth',
    subscriptionFeeIdr: 4500000,
    revShareIdr: 3740000,
    totalIdr: 8240000,
    status: 'Lunas',
    dueDate: '2026-12-10',
    paidAt: '2026-12-09',
  },
  {
    id: 'inv_3',
    invoiceNumber: 'INV-DEE-2026-1203',
    tenantId: 'ten_3',
    tenantName: 'BintangMall Arcade',
    period: 'Desember 2026',
    plan: 'Rev-Share',
    subscriptionFeeIdr: 0,
    revShareIdr: 3680000,
    totalIdr: 3680000,
    status: 'Menunggu',
    dueDate: '2026-12-20',
    paidAt: null,
  },
  {
    id: 'inv_4',
    invoiceNumber: 'INV-DEE-2026-1204',
    tenantId: 'ten_4',
    tenantName: 'KreditCepat Rewards',
    period: 'Desember 2026',
    plan: 'Starter',
    subscriptionFeeIdr: 1500000,
    revShareIdr: 950000,
    totalIdr: 2450000,
    status: 'Lunas',
    dueDate: '2026-12-08',
    paidAt: '2026-12-07',
  },
  {
    id: 'inv_5',
    invoiceNumber: 'INV-DEE-2026-1105',
    tenantId: 'ten_5',
    tenantName: 'PortalGame Lokal',
    period: 'November 2026',
    plan: 'Starter',
    subscriptionFeeIdr: 1500000,
    revShareIdr: 0,
    totalIdr: 1500000,
    status: 'Jatuh Tempo',
    dueDate: '2026-11-30',
    paidAt: null,
  },
];

export const SEED_EVENTS: AdminLiveEvent[] = [
  {
    id: 'evt_1',
    timestamp: new Date(Date.now() - 12000).toISOString(),
    tenantId: 'ten_1',
    tenantName: 'NusaPay SuperApp',
    appId: 'app_nusapay_01',
    gameSlug: 'gates-of-olympus',
    gameTitle: 'Gates of Olympus',
    eventType: 'BALANCE_CHANGED',
    detail: 'Petir Zeus 25x pada tumble ke-3',
    valueLabel: '+1.250 Koin',
  },
  {
    id: 'evt_2',
    timestamp: new Date(Date.now() - 26000).toISOString(),
    tenantId: 'ten_2',
    tenantName: 'SuaraKita Voice Party',
    appId: 'app_voiceparty_01',
    gameSlug: 'greedy-baby',
    gameTitle: 'Greedy Baby',
    eventType: 'GAME_OVER',
    detail: 'Putaran Voice Room menang Mahkota 25x',
    valueLabel: 'Skor 1.250',
  },
  {
    id: 'evt_3',
    timestamp: new Date(Date.now() - 41000).toISOString(),
    tenantId: 'ten_1',
    tenantName: 'NusaPay SuperApp',
    appId: 'app_nusapay_01',
    gameSlug: 'tembak-ikan',
    gameTitle: 'Tembak Ikan',
    eventType: 'AD_REQUESTED',
    detail: 'Hook Rewarded Ad dipicu pemain',
    valueLabel: '+150 Koin',
  },
  {
    id: 'evt_4',
    timestamp: new Date(Date.now() - 59000).toISOString(),
    tenantId: 'ten_4',
    tenantName: 'KreditCepat Rewards',
    appId: 'app_kreditcepat_04',
    gameSlug: 'rocket',
    gameTitle: 'Rocket',
    eventType: 'SCORE_CHANGED',
    detail: 'Cash Out roket di pengali 4.82x',
    valueLabel: 'Skor 482',
  },
];

export function buildInitialTrend(): LiveTrendPoint[] {
  const now = Date.now();
  return Array.from({ length: 14 }, (_, i) => {
    const t = new Date(now - (13 - i) * 4000);
    return {
      label: t.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      activeUsers: 730 + Math.round(Math.sin(i * 0.6) * 28 + (i * 2.5)),
      sessions: 140 + Math.round(Math.cos(i * 0.5) * 18 + i * 1.8),
      revenueK: 31800 + i * 45,
    };
  });
}

export function loadTenants(): TenantApp[] {
  try {
    const raw = localStorage.getItem(ADMIN_TENANTS_KEY);
    if (!raw) return SEED_TENANTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_TENANTS;
    return parsed.map((t: TenantApp) => ({
      ...t,
      allowedGames: sanitizeAllowedSlugs(t.allowedGames),
    }));
  } catch {
    return SEED_TENANTS;
  }
}

export function saveTenants(tenants: TenantApp[]): void {
  try {
    localStorage.setItem(ADMIN_TENANTS_KEY, JSON.stringify(tenants));
  } catch {
    // ignore
  }
}

export function loadGlobalGames(): Record<GameSlug, GlobalGameStats> {
  const seed = buildSeedGlobalGames();
  try {
    const raw = localStorage.getItem(ADMIN_GAMES_KEY);
    if (!raw) return seed;
    const parsed = JSON.parse(raw) as Record<string, GlobalGameStats>;
    const next = { ...seed };
    ALL_SLUGS.forEach((slug) => {
      if (parsed[slug]) next[slug] = parsed[slug];
    });
    return next;
  } catch {
    return seed;
  }
}

export function saveGlobalGames(games: Record<GameSlug, GlobalGameStats>): void {
  try {
    localStorage.setItem(ADMIN_GAMES_KEY, JSON.stringify(games));
  } catch {
    // ignore
  }
}

export function loadInvoices(): TenantInvoice[] {
  try {
    const raw = localStorage.getItem(ADMIN_INVOICES_KEY);
    if (!raw) return SEED_INVOICES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_INVOICES;
  } catch {
    return SEED_INVOICES;
  }
}

export function saveInvoices(invoices: TenantInvoice[]): void {
  try {
    localStorage.setItem(ADMIN_INVOICES_KEY, JSON.stringify(invoices));
  } catch {
    // ignore
  }
}

export function loadEvents(): AdminLiveEvent[] {
  try {
    const raw = localStorage.getItem(ADMIN_EVENTS_KEY);
    if (!raw) return SEED_EVENTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_EVENTS;
  } catch {
    return SEED_EVENTS;
  }
}

export function saveEvents(events: AdminLiveEvent[]): void {
  try {
    localStorage.setItem(ADMIN_EVENTS_KEY, JSON.stringify(events.slice(0, 60)));
  } catch {
    // ignore
  }
}

export const SEED_PARTNER_APPLICATIONS: PartnerApplication[] = [
  {
    id: 'appreq_1',
    appName: 'BelanjaKilat Rewards',
    company: 'PT Belanja Kilat Indonesia',
    email: 'tech-partnership@belanjakilat.id',
    contactPerson: 'Raka Pratama',
    packageName: 'id.belanjakilat.app',
    domain: 'games.belanjakilat.id',
    callbackUrl: 'https://api.belanjakilat.id/v2/dee-webhook',
    requestedPlan: 'Growth',
    requestedRevSharePct: 15,
    selectedGames: [
      'greedy-box',
      'greedy-baby',
      'greedy-lion',
      'gates-of-olympus',
      'mahjong-ways-2',
      'tembak-ikan',
    ],
    notes: 'Integrasi mini game ke tab Loyalty & Voice Room untuk 120rb pengguna aktif bulanan.',
    status: 'Menunggu Review',
    submittedAt: '2026-12-11T09:30:00.000Z',
    reviewedAt: null,
  },
  {
    id: 'appreq_2',
    appName: 'VibeChat Voice Party',
    company: 'PT VibeChat Komunitas Nusantara',
    email: 'dev@vibechat.co.id',
    contactPerson: 'Sinta Maharani',
    packageName: 'id.vibechat.party',
    domain: 'party.vibechat.co.id',
    callbackUrl: 'https://hooks.vibechat.co.id/minigame-callback',
    requestedPlan: 'Rev-Share',
    requestedRevSharePct: 30,
    selectedGames: ['greedy-baby', 'greedy-lion', 'greedy-box', 'roulette', 'rocket'],
    notes: 'Embed mini game langsung di ruang obrolan suara (Voice Party) dengan sinkronisasi koin real-time.',
    status: 'Menunggu Review',
    submittedAt: '2026-12-12T04:15:00.000Z',
    reviewedAt: null,
  },
  {
    id: 'appreq_3',
    appName: 'NusaPay SuperApp',
    company: 'PT Nusa Finansial Digital',
    email: 'platform@nusapay.id',
    contactPerson: 'Dimas Wijaya',
    packageName: 'id.nusapay.superapp',
    domain: 'games.nusapay.id',
    callbackUrl: 'https://api.nusapay.id/webhooks/dee-console',
    requestedPlan: 'Enterprise',
    requestedRevSharePct: 10,
    selectedGames: [...ALL_SLUGS],
    notes: 'Aktivasi paket Enterprise katalog game penuh.',
    status: 'Disetujui',
    submittedAt: '2026-11-20T08:00:00.000Z',
    reviewedAt: '2026-11-21T10:15:00.000Z',
    issuedAppId: 'app_nusapay_01',
    issuedEmbedKey: 'dee_live_98a4f1c2e7b0',
    issuedTenantId: 'ten_1',
  },
];

export function loadPartnerApplications(): PartnerApplication[] {
  try {
    const raw = localStorage.getItem(ADMIN_APPLICATIONS_KEY);
    if (!raw) return SEED_PARTNER_APPLICATIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return SEED_PARTNER_APPLICATIONS;
    return parsed.map((app: PartnerApplication) => ({
      ...app,
      selectedGames: sanitizeAllowedSlugs(app.selectedGames),
    }));
  } catch {
    return SEED_PARTNER_APPLICATIONS;
  }
}

export function savePartnerApplications(apps: PartnerApplication[]): void {
  try {
    localStorage.setItem(ADMIN_APPLICATIONS_KEY, JSON.stringify(apps));
  } catch {
    // ignore
  }
}

export const ROLE_PERMISSION_PRESETS: Record<AdminRole, AdminPermissions> = {
  'DEE · Super Admin': {
    manageTenants: true,
    manageOnboarding: true,
    manageGames: true,
    manageBilling: true,
    accessSdkExport: true,
    manageSystem: true,
  },
  'Ops · Billing & Finance': {
    manageTenants: false,
    manageOnboarding: true,
    manageGames: false,
    manageBilling: true,
    accessSdkExport: true,
    manageSystem: false,
  },
  'Tech · SDK Reviewer': {
    manageTenants: true,
    manageOnboarding: true,
    manageGames: true,
    manageBilling: false,
    accessSdkExport: true,
    manageSystem: false,
  },
};

export const SEED_MANAGED_ADMINS: ManagedAdminUser[] = [
  {
    id: 'adm_owner_dee',
    name: 'DEE · Pemilik Utama',
    email: 'dee.electronic01@gmail.com',
    title: 'Owner & Principal Cloud Architect',
    role: 'DEE · Super Admin',
    isOwner: true,
    active: true,
    permissions: { ...ROLE_PERMISSION_PRESETS['DEE · Super Admin'] },
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'adm_finance_nadia',
    name: 'Nadia Kusuma',
    email: 'nadia.finance@deeelectronic.id',
    title: 'Lead Billing & Rev-Share Ops',
    role: 'Ops · Billing & Finance',
    isOwner: false,
    active: true,
    permissions: { ...ROLE_PERMISSION_PRESETS['Ops · Billing & Finance'] },
    createdAt: '2026-11-18T09:15:00.000Z',
  },
  {
    id: 'adm_sdk_bima',
    name: 'Bima Prakoso',
    email: 'bima.sdk@deeelectronic.id',
    title: 'Senior SDK & Tenant Reviewer',
    role: 'Tech · SDK Reviewer',
    isOwner: false,
    active: true,
    permissions: { ...ROLE_PERMISSION_PRESETS['Tech · SDK Reviewer'] },
    createdAt: '2026-12-02T10:30:00.000Z',
  },
];

export function loadManagedAdmins(): ManagedAdminUser[] {
  try {
    const raw = localStorage.getItem(ADMIN_MANAGED_ADMINS_KEY);
    if (!raw) return SEED_MANAGED_ADMINS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_MANAGED_ADMINS;
    // Ensure owner record is always present and intact
    const hasOwner = parsed.some((a: ManagedAdminUser) => a.isOwner);
    if (!hasOwner) return [SEED_MANAGED_ADMINS[0], ...parsed];
    return parsed;
  } catch {
    return SEED_MANAGED_ADMINS;
  }
}

export function saveManagedAdmins(admins: ManagedAdminUser[]): void {
  try {
    localStorage.setItem(ADMIN_MANAGED_ADMINS_KEY, JSON.stringify(admins));
  } catch {
    // ignore
  }
}

export function loadRestrictSensitiveToOwner(): boolean {
  try {
    const raw = localStorage.getItem(ADMIN_RESTRICT_SENSITIVE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveRestrictSensitiveToOwner(val: boolean): void {
  try {
    localStorage.setItem(ADMIN_RESTRICT_SENSITIVE_KEY, String(val));
  } catch {
    // ignore
  }
}

export function resetAllAdminDemoData(): {
  tenants: TenantApp[];
  games: Record<GameSlug, GlobalGameStats>;
  invoices: TenantInvoice[];
  events: AdminLiveEvent[];
  applications: PartnerApplication[];
  managedAdmins: ManagedAdminUser[];
} {
  const games = buildSeedGlobalGames();
  saveTenants(SEED_TENANTS);
  saveGlobalGames(games);
  saveInvoices(SEED_INVOICES);
  saveEvents(SEED_EVENTS);
  savePartnerApplications(SEED_PARTNER_APPLICATIONS);
  saveManagedAdmins(SEED_MANAGED_ADMINS);
  return {
    tenants: SEED_TENANTS,
    games,
    invoices: SEED_INVOICES,
    events: SEED_EVENTS,
    applications: SEED_PARTNER_APPLICATIONS,
    managedAdmins: SEED_MANAGED_ADMINS,
  };
}

export function generateAppId(appName: string): string {
  const slug = appName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14) || 'partner';
  const suffix = Math.floor(100 + Math.random() * 900);
  return `app_${slug}_${suffix}`;
}

export function generateEmbedKey(): string {
  const chars = 'abcdef0123456789';
  let out = 'dee_live_';
  for (let i = 0; i < 12; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
