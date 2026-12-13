import { User } from 'firebase/auth';
import {
  Unsubscribe,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BOOTSTRAPPED_ADMIN_EMAIL, auth, db } from './firebase';
import {
  AdminLiveEvent,
  DatabaseMode,
  GlobalGameStats,
  ManagedAdminUser,
  PartnerApplication,
  TenantApp,
  TenantInvoice,
} from '../types/admin';
import { GameSlug } from '../types/console';
import {
  SEED_EVENTS,
  SEED_INVOICES,
  SEED_MANAGED_ADMINS,
  SEED_PARTNER_APPLICATIONS,
  SEED_TENANTS,
  buildSeedGlobalGames,
  sanitizeAllowedSlugs,
} from '../data/adminSeed';

export const FIRESTORE_COLLECTIONS = {
  admins: 'admins',
  adminUsers: 'admin_users',
  tenants: 'tenants',
  partnerApplications: 'partner_applications',
  games: 'games',
  events: 'events',
  invoices: 'invoices',
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function clampStr(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function sanitizeTenantPayload(tenant: TenantApp) {
  return {
    id: clampStr(tenant.id, 128),
    name: clampStr(tenant.name, 100),
    company: clampStr(tenant.company, 140),
    appId: clampStr(tenant.appId, 64),
    embedKey: clampStr(tenant.embedKey, 64),
    packagePlan: tenant.packagePlan,
    monthlyFeeIdr: Math.max(0, Number(tenant.monthlyFeeIdr) || 0),
    revSharePct: Math.min(100, Math.max(0, Number(tenant.revSharePct) || 0)),
    status: tenant.status,
    domain: clampStr(tenant.domain, 160),
    packageName: clampStr(tenant.packageName, 160),
    callbackUrl: clampStr(tenant.callbackUrl, 300),
    expiresAt: clampStr(tenant.expiresAt, 20),
    allowedGames: (tenant.allowedGames || []).slice(0, 64),
    activeUsers: Math.max(0, Number(tenant.activeUsers) || 0),
    totalSessions: Math.max(0, Number(tenant.totalSessions) || 0),
    totalCoinsVolume: Math.max(0, Number(tenant.totalCoinsVolume) || 0),
    monthlyRevenueIdr: Math.max(0, Number(tenant.monthlyRevenueIdr) || 0),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeApplicationPayload(
  app: PartnerApplication,
  fallbackUid: string,
  includeCreateTimestamp: boolean
) {
  const base: Record<string, unknown> = {
    id: clampStr(app.id, 128),
    appName: clampStr(app.appName, 100),
    company: clampStr(app.company, 140),
    email: clampStr(app.email, 160),
    contactPerson: clampStr(app.contactPerson, 100),
    packageName: clampStr(app.packageName, 160),
    domain: clampStr(app.domain, 160),
    callbackUrl: clampStr(app.callbackUrl, 300),
    requestedPlan: app.requestedPlan,
    requestedRevSharePct: Math.min(100, Math.max(0, Number(app.requestedRevSharePct) || 0)),
    selectedGames: (app.selectedGames || []).slice(0, 64),
    notes: clampStr(app.notes, 600),
    status: app.status,
    submittedAt: clampStr(app.submittedAt, 40),
    reviewedAt: app.reviewedAt ? clampStr(app.reviewedAt, 40) : null,
    submittedByUid: clampStr(app.submittedByUid || fallbackUid, 128),
    updatedAt: serverTimestamp(),
  };

  if (includeCreateTimestamp) {
    base.createdAt = serverTimestamp();
  }
  if (app.issuedAppId) base.issuedAppId = clampStr(app.issuedAppId, 64);
  if (app.issuedEmbedKey) base.issuedEmbedKey = clampStr(app.issuedEmbedKey, 64);
  if (app.issuedTenantId) base.issuedTenantId = clampStr(app.issuedTenantId, 128);

  return base;
}

function sanitizeGameStatPayload(slug: GameSlug, stat: GlobalGameStats) {
  return {
    slug: clampStr(slug, 64),
    enabled: Boolean(stat.enabled),
    totalPlays: Math.max(0, Number(stat.totalPlays) || 0),
    avgDurationSec: Math.max(0, Number(stat.avgDurationSec) || 0),
    totalCoinsVolume: Math.max(0, Number(stat.totalCoinsVolume) || 0),
    conversionRatePct: Math.min(100, Math.max(0, Number(stat.conversionRatePct) || 0)),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeInvoicePayload(inv: TenantInvoice) {
  return {
    id: clampStr(inv.id, 128),
    invoiceNumber: clampStr(inv.invoiceNumber, 64),
    tenantId: clampStr(inv.tenantId, 128),
    tenantName: clampStr(inv.tenantName, 120),
    period: clampStr(inv.period, 40),
    plan: inv.plan,
    subscriptionFeeIdr: Math.max(0, Number(inv.subscriptionFeeIdr) || 0),
    revShareIdr: Math.max(0, Number(inv.revShareIdr) || 0),
    totalIdr: Math.max(0, Number(inv.totalIdr) || 0),
    status: inv.status,
    dueDate: clampStr(inv.dueDate, 20),
    paidAt: inv.paidAt ? clampStr(inv.paidAt, 20) : null,
    updatedAt: serverTimestamp(),
  };
}

function sanitizeEventPayload(evt: AdminLiveEvent) {
  return {
    id: clampStr(evt.id, 128),
    timestamp: clampStr(evt.timestamp, 40),
    tenantId: clampStr(evt.tenantId, 128),
    tenantName: clampStr(evt.tenantName, 120),
    appId: clampStr(evt.appId, 64),
    gameSlug: clampStr(evt.gameSlug, 64),
    gameTitle: clampStr(evt.gameTitle, 100),
    eventType: evt.eventType,
    detail: clampStr(evt.detail, 240),
    valueLabel: clampStr(evt.valueLabel, 64),
    createdAt: serverTimestamp(),
  };
}

function sanitizeManagedAdminPayload(admin: ManagedAdminUser) {
  return {
    id: clampStr(admin.id, 128),
    name: clampStr(admin.name, 100),
    email: clampStr(admin.email, 200),
    title: clampStr(admin.title, 100),
    role: admin.role,
    isOwner: Boolean(admin.isOwner),
    active: Boolean(admin.active),
    permissions: {
      manageTenants: Boolean(admin.permissions.manageTenants),
      manageOnboarding: Boolean(admin.permissions.manageOnboarding),
      manageGames: Boolean(admin.permissions.manageGames),
      manageBilling: Boolean(admin.permissions.manageBilling),
      accessSdkExport: Boolean(admin.permissions.accessSdkExport),
      manageSystem: Boolean(admin.permissions.manageSystem),
    },
    createdAt: clampStr(admin.createdAt || new Date().toISOString(), 40),
    updatedAt: serverTimestamp(),
  };
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  const adminPath = `${FIRESTORE_COLLECTIONS.admins}/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.admins, user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, adminPath);
  }
}

export async function seedFirestoreIfEmpty(forceOverwrite = false): Promise<{
  ok: boolean;
  seeded: boolean;
  message: string;
}> {
  const user = auth.currentUser;
  if (!user) {
    return {
      ok: false,
      seeded: false,
      message: 'Silakan masuk dengan akun Google Admin terlebih dahulu untuk menyinkronkan Cloud Firestore.',
    };
  }

  try {
    const isAdmin = await checkIsUserAdmin(user);
    if (!isAdmin) {
      return {
        ok: false,
        seeded: false,
        message: 'Hanya akun Admin terverifikasi yang dapat menginisialisasi koleksi Cloud Firestore.',
      };
    }

    const batch = writeBatch(db);
    let wroteAny = false;

    const tenantsSnap = forceOverwrite
      ? { empty: true }
      : await getDocs(query(collection(db, FIRESTORE_COLLECTIONS.tenants), limit(1)));
    if (tenantsSnap.empty) {
      SEED_TENANTS.forEach((t) => {
        batch.set(doc(db, FIRESTORE_COLLECTIONS.tenants, t.id), sanitizeTenantPayload(t));
      });
      wroteAny = true;
    }

    const appsSnap = forceOverwrite
      ? { empty: true }
      : await getDocs(
          query(collection(db, FIRESTORE_COLLECTIONS.partnerApplications), limit(1))
        );
    if (appsSnap.empty) {
      SEED_PARTNER_APPLICATIONS.forEach((a) => {
        batch.set(
          doc(db, FIRESTORE_COLLECTIONS.partnerApplications, a.id),
          sanitizeApplicationPayload(a, user.uid, true)
        );
      });
      wroteAny = true;
    }

    const gamesSnap = forceOverwrite
      ? { empty: true }
      : await getDocs(query(collection(db, FIRESTORE_COLLECTIONS.games), limit(1)));
    if (gamesSnap.empty) {
      const seedGames = buildSeedGlobalGames();
      (Object.keys(seedGames) as GameSlug[]).forEach((slug) => {
        batch.set(
          doc(db, FIRESTORE_COLLECTIONS.games, slug),
          sanitizeGameStatPayload(slug, seedGames[slug])
        );
      });
      wroteAny = true;
    }

    const invoicesSnap = forceOverwrite
      ? { empty: true }
      : await getDocs(query(collection(db, FIRESTORE_COLLECTIONS.invoices), limit(1)));
    if (invoicesSnap.empty) {
      SEED_INVOICES.forEach((inv) => {
        batch.set(doc(db, FIRESTORE_COLLECTIONS.invoices, inv.id), sanitizeInvoicePayload(inv));
      });
      wroteAny = true;
    }

    const eventsSnap = forceOverwrite
      ? { empty: true }
      : await getDocs(query(collection(db, FIRESTORE_COLLECTIONS.events), limit(1)));
    if (eventsSnap.empty) {
      SEED_EVENTS.forEach((ev) => {
        batch.set(doc(db, FIRESTORE_COLLECTIONS.events, ev.id), sanitizeEventPayload(ev));
      });
      wroteAny = true;
    }

    const adminUsersSnap = forceOverwrite
      ? { empty: true }
      : await getDocs(query(collection(db, FIRESTORE_COLLECTIONS.adminUsers), limit(1)));
    if (adminUsersSnap.empty) {
      SEED_MANAGED_ADMINS.forEach((adm) => {
        batch.set(
          doc(db, FIRESTORE_COLLECTIONS.adminUsers, adm.id),
          sanitizeManagedAdminPayload(adm)
        );
      });
      wroteAny = true;
    }

    if (wroteAny) {
      await batch.commit();
    }

    return {
      ok: true,
      seeded: wroteAny,
      message: wroteAny
        ? 'Koleksi Cloud Firestore berhasil diinisialisasi dengan data awal.'
        : 'Cloud Firestore terhubung dan seluruh koleksi sudah tersedia.',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

export interface FirestoreSyncCallbacks {
  onTenants: (tenants: TenantApp[]) => void;
  onApplications: (apps: PartnerApplication[]) => void;
  onGames: (games: Record<GameSlug, GlobalGameStats>) => void;
  onInvoices: (invoices: TenantInvoice[]) => void;
  onEvents: (events: AdminLiveEvent[]) => void;
  onManagedAdmins?: (admins: ManagedAdminUser[]) => void;
  onStatusChange: (status: {
    mode: DatabaseMode;
    connected: boolean;
    isAdmin: boolean;
    message: string;
    lastSyncAt: string | null;
  }) => void;
}

export function subscribeFirestoreCollections(
  user: User | null,
  authReady: boolean,
  callbacks: FirestoreSyncCallbacks
): () => void {
  if (!authReady) {
    callbacks.onStatusChange({
      mode: 'local',
      connected: false,
      isAdmin: false,
      message: 'Memeriksa sesi autentikasi Firebase...',
      lastSyncAt: null,
    });
    return () => {};
  }

  if (!user) {
    callbacks.onStatusChange({
      mode: 'local',
      connected: false,
      isAdmin: false,
      message: 'Mode Lokal aktif. Masuk dengan Google untuk sinkronisasi Cloud Firestore.',
      lastSyncAt: null,
    });
    return () => {};
  }

  let cancelled = false;
  const unsubs: Unsubscribe[] = [];

  const markLive = (isAdmin: boolean) => {
    if (cancelled) return;
    callbacks.onStatusChange({
      mode: 'firestore',
      connected: true,
      isAdmin,
      message: isAdmin
        ? `Cloud Firestore terhubung sebagai Admin (${user.email}).`
        : `Cloud Firestore terhubung sebagai Mitra (${user.email}).`,
      lastSyncAt: new Date().toISOString(),
    });
  };

  checkIsUserAdmin(user)
    .then((isAdmin) => {
      if (cancelled) return;

      if (!isAdmin) {
        // Non-admin verified partner: scoped queries only (matches firestore.rules allow list)
        const appsPath = FIRESTORE_COLLECTIONS.partnerApplications;
        unsubs.push(
          onSnapshot(
            query(
              collection(db, appsPath),
              where('submittedByUid', '==', user.uid),
              limit(50)
            ),
            (snap) => {
              const items = snap.docs
                .map((d) => {
                  const data = d.data() as PartnerApplication;
                  return {
                    ...data,
                    selectedGames: sanitizeAllowedSlugs(data.selectedGames),
                  };
                })
                .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
              callbacks.onApplications(items);
              markLive(false);
            },
            (error) => handleFirestoreError(error, OperationType.LIST, appsPath)
          )
        );

        const gamesPath = FIRESTORE_COLLECTIONS.games;
        unsubs.push(
          onSnapshot(
            query(collection(db, gamesPath), where('enabled', '==', true), limit(60)),
            (snap) => {
              if (!snap.empty) {
                const merged = buildSeedGlobalGames();
                snap.docs.forEach((d) => {
                  const data = d.data() as GlobalGameStats & { slug?: GameSlug };
                  const slug = (data.slug || d.id) as GameSlug;
                  if (merged[slug]) {
                    merged[slug] = {
                      enabled: data.enabled ?? merged[slug].enabled,
                      totalPlays: data.totalPlays ?? merged[slug].totalPlays,
                      avgDurationSec: data.avgDurationSec ?? merged[slug].avgDurationSec,
                      totalCoinsVolume: data.totalCoinsVolume ?? merged[slug].totalCoinsVolume,
                      conversionRatePct: data.conversionRatePct ?? merged[slug].conversionRatePct,
                    };
                  }
                });
                callbacks.onGames(merged);
              }
              markLive(false);
            },
            (error) => handleFirestoreError(error, OperationType.LIST, gamesPath)
          )
        );
        return;
      }

      // Admin user: subscribe to all Cloud Console collections (bounded with limit)
      const tenantsPath = FIRESTORE_COLLECTIONS.tenants;
      unsubs.push(
        onSnapshot(
          query(collection(db, tenantsPath), limit(100)),
          (snap) => {
            const items = snap.docs.map((d) => {
              const data = d.data() as TenantApp;
              return {
                ...data,
                allowedGames: sanitizeAllowedSlugs(data.allowedGames),
              };
            });
            if (items.length > 0) callbacks.onTenants(items);
            markLive(true);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, tenantsPath)
        )
      );

      const appsPath = FIRESTORE_COLLECTIONS.partnerApplications;
      unsubs.push(
        onSnapshot(
          query(collection(db, appsPath), limit(100)),
          (snap) => {
            const items = snap.docs
              .map((d) => {
                const data = d.data() as PartnerApplication;
                return {
                  ...data,
                  selectedGames: sanitizeAllowedSlugs(data.selectedGames),
                };
              })
              .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
            if (items.length > 0) callbacks.onApplications(items);
            markLive(true);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, appsPath)
        )
      );

      const gamesPath = FIRESTORE_COLLECTIONS.games;
      unsubs.push(
        onSnapshot(
          query(collection(db, gamesPath), limit(60)),
          (snap) => {
            if (!snap.empty) {
              const merged = buildSeedGlobalGames();
              snap.docs.forEach((d) => {
                const data = d.data() as GlobalGameStats & { slug?: GameSlug };
                const slug = (data.slug || d.id) as GameSlug;
                if (merged[slug]) {
                  merged[slug] = {
                    enabled: data.enabled ?? merged[slug].enabled,
                    totalPlays: data.totalPlays ?? merged[slug].totalPlays,
                    avgDurationSec: data.avgDurationSec ?? merged[slug].avgDurationSec,
                    totalCoinsVolume: data.totalCoinsVolume ?? merged[slug].totalCoinsVolume,
                    conversionRatePct: data.conversionRatePct ?? merged[slug].conversionRatePct,
                  };
                }
              });
              callbacks.onGames(merged);
            }
            markLive(true);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, gamesPath)
        )
      );

      const invoicesPath = FIRESTORE_COLLECTIONS.invoices;
      unsubs.push(
        onSnapshot(
          query(collection(db, invoicesPath), limit(100)),
          (snap) => {
            const items = snap.docs.map((d) => d.data() as TenantInvoice);
            if (items.length > 0) callbacks.onInvoices(items);
            markLive(true);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, invoicesPath)
        )
      );

      const eventsPath = FIRESTORE_COLLECTIONS.events;
      unsubs.push(
        onSnapshot(
          query(collection(db, eventsPath), orderBy('timestamp', 'desc'), limit(60)),
          (snap) => {
            const items = snap.docs.map((d) => d.data() as AdminLiveEvent);
            if (items.length > 0) callbacks.onEvents(items);
            markLive(true);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, eventsPath)
        )
      );

      if (callbacks.onManagedAdmins) {
        const adminUsersPath = FIRESTORE_COLLECTIONS.adminUsers;
        unsubs.push(
          onSnapshot(
            query(collection(db, adminUsersPath), limit(50)),
            (snap) => {
              if (!snap.empty) {
                const items = snap.docs
                  .map((d) => d.data() as ManagedAdminUser)
                  .sort((a, b) => Number(b.isOwner) - Number(a.isOwner));
                callbacks.onManagedAdmins?.(items);
              }
              markLive(true);
            },
            (error) => {
              // Fallback cleanly to localStorage if rules restrict access
              console.warn('Sinkronisasi koleksi admin_users dialihkan ke Mode Lokal:', error.message);
            }
          )
        );
      }
    })
    .catch((err) => {
      if (cancelled) return;
      callbacks.onStatusChange({
        mode: 'local',
        connected: false,
        isAdmin: false,
        message: err instanceof Error ? err.message : 'Gagal memeriksa izin Firestore.',
        lastSyncAt: null,
      });
    });

  return () => {
    cancelled = true;
    unsubs.forEach((u) => u());
  };
}

export async function syncTenantToFirestore(tenant: TenantApp): Promise<void> {
  if (!auth.currentUser) return;
  const path = `${FIRESTORE_COLLECTIONS.tenants}/${tenant.id}`;
  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.tenants, tenant.id), sanitizeTenantPayload(tenant));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncApplicationToFirestore(
  app: PartnerApplication,
  isNew = false
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `${FIRESTORE_COLLECTIONS.partnerApplications}/${app.id}`;
  try {
    if (isNew) {
      await setDoc(
        doc(db, FIRESTORE_COLLECTIONS.partnerApplications, app.id),
        sanitizeApplicationPayload(app, user.uid, true)
      );
    } else {
      const updatePayload: Record<string, unknown> = {
        status: app.status,
        reviewedAt: app.reviewedAt ? clampStr(app.reviewedAt, 40) : null,
        notes: clampStr(app.notes, 600),
        updatedAt: serverTimestamp(),
      };
      if (app.issuedAppId) updatePayload.issuedAppId = clampStr(app.issuedAppId, 64);
      if (app.issuedEmbedKey) updatePayload.issuedEmbedKey = clampStr(app.issuedEmbedKey, 64);
      if (app.issuedTenantId) updatePayload.issuedTenantId = clampStr(app.issuedTenantId, 128);
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.partnerApplications, app.id), updatePayload, {
        merge: true,
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function syncGameStatToFirestore(
  slug: GameSlug,
  stat: GlobalGameStats
): Promise<void> {
  if (!auth.currentUser) return;
  const path = `${FIRESTORE_COLLECTIONS.games}/${slug}`;
  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.games, slug), sanitizeGameStatPayload(slug, stat));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncInvoiceToFirestore(invoice: TenantInvoice): Promise<void> {
  if (!auth.currentUser) return;
  const path = `${FIRESTORE_COLLECTIONS.invoices}/${invoice.id}`;
  try {
    await setDoc(
      doc(db, FIRESTORE_COLLECTIONS.invoices, invoice.id),
      sanitizeInvoicePayload(invoice)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function pushEventToFirestore(evt: AdminLiveEvent): Promise<void> {
  if (!auth.currentUser) return;
  const path = `${FIRESTORE_COLLECTIONS.events}/${evt.id}`;
  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.events, evt.id), sanitizeEventPayload(evt));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncManagedAdminToFirestore(admin: ManagedAdminUser): Promise<boolean> {
  if (!auth.currentUser) return false;
  const path = `${FIRESTORE_COLLECTIONS.adminUsers}/${admin.id}`;
  try {
    await setDoc(
      doc(db, FIRESTORE_COLLECTIONS.adminUsers, admin.id),
      sanitizeManagedAdminPayload(admin)
    );
    return true;
  } catch (error) {
    console.warn(`Fallback lokal untuk ${path}:`, error instanceof Error ? error.message : error);
    return false;
  }
}

export async function deleteManagedAdminFromFirestore(adminId: string): Promise<boolean> {
  if (!auth.currentUser) return false;
  const path = `${FIRESTORE_COLLECTIONS.adminUsers}/${adminId}`;
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.adminUsers, adminId));
    return true;
  } catch (error) {
    console.warn(`Fallback lokal hapus ${path}:`, error instanceof Error ? error.message : error);
    return false;
  }
}
