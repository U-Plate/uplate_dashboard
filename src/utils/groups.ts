import type { DeliveryStatus, GroupResponse, GroupState } from '../api/groups';

export const GROUP_STATE_LABELS: Record<GroupState, string> = {
  open: 'Enrollment open',
  closed: 'Enrollment closed',
  ended: 'Ended',
  archived: 'Archived',
};

/** Provider acceptance is "Sent", never "Delivered": inbox arrival is unknown. */
export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  pending: 'Queued',
  sending: 'Sending',
  accepted: 'Sent',
  failed: 'Failed',
  superseded: 'Replaced by a later week',
  skipped: 'Not sent',
};

export function formatGroupDate(value: number | null | undefined, timeZone: string, withTime = false): string {
  if (value == null) return '—';
  return new Date(value).toLocaleString(undefined, {
    timeZone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

/** "2027-04-30" -> "Apr 30, 2027", without shifting the calendar day. */
export function formatLocalDay(value: string): string {
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return value;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function todayLocalDay(timeZone: string, now = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export interface ResponseSection {
  key: string;
  label: string;
  responses: GroupResponse[];
}

/** Initial (welcome) responses first, then weeks newest first. */
export function groupResponsesByPeriod(responses: GroupResponse[]): ResponseSection[] {
  const sections = new Map<string, ResponseSection>();
  for (const r of responses) {
    const key = r.kind === 'initial' ? 'initial' : `week-${r.period}`;
    if (!sections.has(key)) {
      sections.set(key, {
        key,
        label: r.kind === 'initial' ? 'First impressions (welcome email)' : `Week ${r.period}`,
        responses: [],
      });
    }
    sections.get(key)!.responses.push(r);
  }
  const weekNumber = (key: string) => (key === 'initial' ? Infinity : Number(key.slice(5)));
  return [...sections.values()].sort((a, b) => weekNumber(b.key) - weekNumber(a.key));
}

export interface GroupFormValues {
  name: string;
  emailEndDate: string;
  questions: string[];
}

/** Client-side checks mirroring the backend's limits; returns an error or null. */
export function validateGroupForm(values: GroupFormValues, today: string, isEditing: boolean): string | null {
  if (!values.name.trim()) return 'Give the group a name.';
  if (values.name.trim().length > 80) return 'Names can be at most 80 characters.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.emailEndDate)) return 'Choose the last day for group emails.';
  if (!isEditing && values.emailEndDate < today) return 'The email end date must be today or later.';
  const questions = values.questions.map((q) => q.trim());
  if (questions.length === 0 || questions.length > 5) return 'Add between 1 and 5 feedback questions.';
  if (questions.some((q) => !q)) return 'Remove or fill in blank questions.';
  if (questions.some((q) => q.length > 300)) return 'Questions can be at most 300 characters.';
  return null;
}

/** "Dec 1, 11:33 PM": the year only when it isn't the current one. */
export function formatGroupMoment(value: number | null | undefined, timeZone: string, withTime = true): string | null {
  if (value == null) return null;
  const date = new Date(value);
  const year = (d: Date) => new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric' }).format(d);
  return date.toLocaleString(undefined, {
    timeZone,
    month: 'short',
    day: 'numeric',
    ...(year(date) !== year(new Date()) ? { year: 'numeric' } : {}),
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

/** "America/Indiana/Indianapolis" -> "Indianapolis time". */
export function timeZoneLabel(timeZone: string): string {
  return `${timeZone.split('/').pop()?.replace(/_/g, ' ') ?? timeZone} time`;
}
