import { SCHOOL } from '../config';
import { getAdminKey } from '../utils/adminKey';
import { api } from './client';

export type GroupState = 'open' | 'closed' | 'ended' | 'archived';

export interface UserGroup {
  id: string;
  school: string;
  name: string;
  description: string;
  state: GroupState;
  enrollmentOpen: boolean;
  weeklyEnabled: boolean;
  /** Inclusive last email day, YYYY-MM-DD in the group's timezone. */
  emailEndDate: string;
  emailEndAt: number;
  timezone: string;
  welcomeMessage: string;
  feedbackIntroduction: string;
  questions: string[];
  questionVersionId: string;
  noticeVersion: number;
  archivedAt: number | null;
  createdAt: number;
  updatedAt: number;
  inviteUrl: string;
  counts: {
    joined: number;
    weeklyOptedIn: number;
    responses: number;
    failedEmails: number;
  };
}

export interface GroupMember {
  id: string;
  name: string | null;
  email: string;
  provider: string;
  joinedAt: number;
  source: string | null;
  deviceCategory: string | null;
  weeklyOptIn: boolean;
  unsubscribedAt: number | null;
  suppressedAt: number | null;
  suppressionReason: string | null;
  welcomeStatus: DeliveryStatus | null;
  lastAcceptedAt: number | null;
  lastAcceptedKind: string | null;
  failure: { status: DeliveryStatus; error: string | null; at: number } | null;
  nextFeedbackEmailAt: number | null;
}

export interface GroupResponse {
  inviteId: string;
  kind: 'initial' | 'weekly';
  period: number;
  submittedAt: number;
  member: { id: string; name: string | null; email: string };
  items: { prompt: string; answer: string }[];
}

export type DeliveryStatus = 'pending' | 'sending' | 'accepted' | 'failed' | 'superseded' | 'skipped';

export interface GroupDelivery {
  id: string;
  kind: 'welcome' | 'weekly';
  period: number;
  status: DeliveryStatus;
  dueAt: number;
  attempts: number;
  acceptedAt: number | null;
  error: string | null;
  updatedAt: number;
  member: { name: string | null; email: string };
}

export interface GroupInput {
  name: string;
  description: string;
  enrollmentOpen: boolean;
  weeklyEnabled: boolean;
  emailEndDate: string;
  welcomeMessage: string;
  feedbackIntroduction: string;
  questions: string[];
}

export const DEFAULT_GROUP_QUESTIONS = [
  'What did you use UPlate for this week?',
  'What was frustrating?',
  'What would you improve?',
];
export const GROUP_TIMEZONE = 'America/Indiana/Indianapolis';
export const MAX_GROUP_QUESTIONS = 5;

const path = (action: string, query: Record<string, string | number> = {}) => {
  const params = new URLSearchParams({ key: getAdminKey() });
  for (const [k, v] of Object.entries(query)) params.set(k, String(v));
  return `/${SCHOOL}/groups/${action}?${params}`;
};

interface GroupResponseBody {
  status: boolean;
  group: UserGroup;
  resumeRequired?: boolean;
}

export const groupsApi = {
  async list() {
    const res = await api.get<{ status: boolean; groups: UserGroup[] }>(path('adminList'), { cache: 'no-store' });
    return res.groups;
  },

  async get(id: string) {
    const res = await api.get<GroupResponseBody>(path('adminGet', { groupID: id }), { cache: 'no-store' });
    return res.group;
  },

  async create(input: GroupInput) {
    const res = await api.post<GroupResponseBody>(path('adminCreate'), input);
    return res.group;
  },

  /** Partial update; only the fields given change. */
  async update(id: string, input: Partial<GroupInput>) {
    return api.post<GroupResponseBody>(path('adminUpdate', { groupID: id }), input);
  },

  async archive(id: string) {
    const res = await api.post<GroupResponseBody>(path('adminArchive', { groupID: id }), {});
    return res.group;
  },

  async members(id: string, offset = 0, limit = 50) {
    return api.get<{ status: boolean; total: number; members: GroupMember[] }>(
      path('adminMembers', { groupID: id, offset, limit }),
      { cache: 'no-store' },
    );
  },

  async responses(id: string, offset = 0, limit = 50) {
    return api.get<{ status: boolean; total: number; responses: GroupResponse[] }>(
      path('adminResponses', { groupID: id, offset, limit }),
      { cache: 'no-store' },
    );
  },

  async deliveries(id: string, status: DeliveryStatus | '' = '', offset = 0, limit = 50) {
    const query: Record<string, string | number> = { groupID: id, offset, limit };
    if (status) query.status = status;
    return api.get<{ status: boolean; deliveries: GroupDelivery[] }>(path('adminDeliveries', query), {
      cache: 'no-store',
    });
  },
};
