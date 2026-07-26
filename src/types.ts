export type PageId = 'overview' | 'tasks' | 'leads' | 'import' | 'export' | 'settings' | 'logs';

export type LeadStatus = 'new' | 'interesting' | 'not-fit' | 'duplicate' | 'exported';

export type SiteStatus = 'working' | 'down' | 'ssl-error' | 'slow' | 'missing' | 'manual';

export type CandidateQuality = 'strong' | 'review' | 'rejected';

export type TaskStatus =
  | 'draft'
  | 'queued'
  | 'running'
  | 'searching'
  | 'checking'
  | 'enriching'
  | 'scoring'
  | 'completed'
  | 'completed-with-errors'
  | 'stopped';

export type TaskDepth = 'light' | 'normal' | 'deep';

export interface LeadSignals {
  hasWebsite: boolean;
  siteWorks: boolean;
  mobileFriendly: boolean;
  hasForm: boolean;
  hasBooking: boolean;
  hasHttps: boolean;
  hasErrors: boolean;
  staleContent: boolean;
  hasContactsPage: boolean;
  hasEmail: boolean;
  hasPhone: boolean;
  isLocalBusiness: boolean;
  isLargeNetwork: boolean;
  siteType: 'no-site' | 'business-card' | 'landing' | 'shop' | 'old-site' | 'modern-site' | 'unknown';
}

export interface StatusHistoryItem {
  status: LeadStatus;
  date: string;
  note: string;
}

export interface Lead {
  id: string;
  taskId: string;
  name: string;
  niche: string;
  city: string;
  country: string;
  website: string;
  phone: string;
  email: string;
  contactPage: string;
  sourceUrl: string;
  sourceName: string;
  description: string;
  address: string;
  socials: string[];
  checkedAt: string;
  siteStatus: SiteStatus;
  leadStatus: LeadStatus;
  score: number;
  reason: string;
  suggestedOffer: string;
  aiComment: string;
  managerComment: string;
  risks: string[];
  missingData: string[];
  tags: string[];
  candidateQuality: CandidateQuality;
  qualityReason: string;
  signals: LeadSignals;
  duplicateOf?: string;
  possibleDuplicate?: string;
  statusHistory: StatusHistoryItem[];
}

export interface SearchTaskInput {
  title: string;
  niche: string;
  city: string;
  country: string;
  keywords: string;
  offer: string;
  limit: number;
  depth: TaskDepth;
  enableAi: boolean;
  autoExport: boolean;
}

export interface SearchTask extends SearchTaskInput {
  id: string;
  status: TaskStatus;
  progress: number;
  found: number;
  checked: number;
  duplicates: number;
  errors: number;
  leadsKept: number;
  startedAt: string;
  completedAt: string;
}

export interface LogEntry {
  id: string;
  taskId: string;
  level: 'info' | 'warning' | 'error';
  message: string;
  url?: string;
  createdAt: string;
}

export interface DashboardSettings {
  safeMode: boolean;
  requestDelayMs: number;
  requestLimit: number;
  openRouterModel: string;
  googleSheetsId: string;
  blockedDomains: string;
  scoringTemplate: string;
}

export interface LeadFilters {
  query: string;
  city: string;
  niche: string;
  minScore: number;
  maxScore: number;
  hasEmail: boolean;
  hasPhone: boolean;
  siteDown: boolean;
  noWebsite: boolean;
  noForm: boolean;
  oldSite: boolean;
  highPotential: boolean;
  candidateQuality: CandidateQuality | 'all';
  status: LeadStatus | 'all';
  source: string;
}

export interface CsvCompanyRow {
  name: string;
  website: string;
  city: string;
  country: string;
  niche: string;
  phone: string;
  email: string;
  sourceUrl: string;
  sourceName?: string;
  description: string;
  address: string;
  candidateQuality?: CandidateQuality;
  qualityReason?: string;
}
