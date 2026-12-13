import { GameSlug } from './console';

export type AdminTab =
  | 'overview'
  | 'tenants'
  | 'onboarding'
  | 'games'
  | 'analytics'
  | 'finance'
  | 'sdk'
  | 'firebase'
  | 'profile';

export type AdminRole =
  | 'DEE · Super Admin'
  | 'Ops · Billing & Finance'
  | 'Tech · SDK Reviewer';

export type PackagePlan = 'Starter' | 'Growth' | 'Enterprise' | 'Rev-Share';
export type TenantStatus = 'Aktif' | 'Masa Tenggang' | 'Suspended';
export type InvoiceStatus = 'Lunas' | 'Menunggu' | 'Jatuh Tempo';
export type PartnerApplicationStatus = 'Menunggu Review' | 'Disetujui' | 'Ditolak';
export type DatabaseMode = 'firestore' | 'local';

export interface TenantApp {
  id: string;
  name: string;
  company: string;
  appId: string;
  embedKey: string;
  packagePlan: PackagePlan;
  monthlyFeeIdr: number;
  revSharePct: number;
  status: TenantStatus;
  domain: string;
  packageName: string;
  callbackUrl: string;
  expiresAt: string;
  allowedGames: GameSlug[];
  activeUsers: number;
  totalSessions: number;
  totalCoinsVolume: number;
  monthlyRevenueIdr: number;
}

export interface PartnerApplication {
  id: string;
  appName: string;
  company: string;
  email: string;
  contactPerson: string;
  packageName: string;
  domain: string;
  callbackUrl: string;
  requestedPlan: PackagePlan;
  requestedRevSharePct: number;
  selectedGames: GameSlug[];
  notes: string;
  status: PartnerApplicationStatus;
  submittedAt: string;
  reviewedAt: string | null;
  submittedByUid?: string;
  issuedAppId?: string;
  issuedEmbedKey?: string;
  issuedTenantId?: string;
}

export interface GlobalGameStats {
  enabled: boolean;
  totalPlays: number;
  avgDurationSec: number;
  totalCoinsVolume: number;
  conversionRatePct: number;
}

export interface AdminLiveEvent {
  id: string;
  timestamp: string;
  tenantId: string;
  tenantName: string;
  appId: string;
  gameSlug: GameSlug | 'system';
  gameTitle: string;
  eventType:
    | 'GAME_STARTED'
    | 'SCORE_CHANGED'
    | 'GAME_OVER'
    | 'BALANCE_CHANGED'
    | 'AD_REQUESTED'
    | 'SUBSCRIPTION_EVENT';
  detail: string;
  valueLabel: string;
}

export interface TenantInvoice {
  id: string;
  invoiceNumber: string;
  tenantId: string;
  tenantName: string;
  period: string;
  plan: PackagePlan;
  subscriptionFeeIdr: number;
  revShareIdr: number;
  totalIdr: number;
  status: InvoiceStatus;
  dueDate: string;
  paidAt: string | null;
}

export interface AdminPermissions {
  manageTenants: boolean;
  manageOnboarding: boolean;
  manageGames: boolean;
  manageBilling: boolean;
  accessSdkExport: boolean;
  manageSystem: boolean;
}

export interface ManagedAdminUser {
  id: string;
  name: string;
  email: string;
  title: string;
  role: AdminRole;
  isOwner: boolean;
  active: boolean;
  permissions: AdminPermissions;
  createdAt: string;
}

export interface LiveTrendPoint {
  label: string;
  activeUsers: number;
  sessions: number;
  revenueK: number;
}

