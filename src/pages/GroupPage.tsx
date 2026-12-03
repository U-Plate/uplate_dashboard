import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  groupsApi,
  type DeliveryStatus,
  type GroupDelivery,
  type GroupInput,
  type GroupMember,
  type GroupResponse,
  type UserGroup,
} from '../api/groups';
import { Button } from '../components/Button';
import { DataTable, type Column } from '../components/DataTable';
import {
  DELIVERY_STATUS_LABELS,
  formatGroupMoment,
  formatLocalDay,
  groupResponsesByPeriod,
  timeZoneLabel,
} from '../utils/groups';
import './SchoolwideCompetitions.css';
import './Groups.css';

type Tab = 'members' | 'feedback' | 'emails';
const PAGE = 50;

const message = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

export function GroupPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [group, setGroup] = useState<UserGroup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    (location.state as { resumeRequired?: boolean } | null)?.resumeRequired
      ? 'The end date was extended. Weekly emails and enrollment stay off until you resume them below.'
      : null,
  );
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('members');
  const [copied, setCopied] = useState(false);
  const [emailStatus, setEmailStatus] = useState<DeliveryStatus | ''>('');

  const reload = useCallback(() => {
    groupsApi
      .get(id)
      .then(setGroup)
      .catch((reason) => setError(message(reason, 'Could not load the group.')));
  }, [id]);

  useEffect(reload, [reload]);

  async function change(patch: Partial<GroupInput>, done: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await groupsApi.update(id, patch);
      setGroup(res.group);
      setNotice(done);
    } catch (reason) {
      setError(message(reason, 'Could not update the group.'));
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    if (!window.confirm('Archive this group? Members and responses are kept, enrollment closes, and pending emails stop. This cannot be undone.')) return;
    setBusy(true);
    try {
      setGroup(await groupsApi.archive(id));
      setNotice('Group archived.');
    } catch (reason) {
      setError(message(reason, 'Could not archive the group.'));
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!group) return;
    await navigator.clipboard.writeText(group.inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!group) {
    return error ? (
      <div className="schoolwide-page">
        <div className="schoolwide-alert" role="alert">{error}</div>
      </div>
    ) : (
      <div className="schoolwide-loading">Loading group…</div>
    );
  }

  const archived = group.state === 'archived';
  const ended = group.state === 'ended';
  const beta = /[?&]env=beta\b/.test(group.inviteUrl);
  const enrollmentLabel = archived ? 'Archived' : ended ? 'Ended' : group.enrollmentOpen ? 'Open' : 'Closed';
  const weeklyOn = group.weeklyEnabled && !archived && !ended;

  function openTab(next: Tab, status: DeliveryStatus | '' = '') {
    setEmailStatus(status);
    setTab(next);
  }

  return (
    <div className="schoolwide-page schoolwide-page--detail group-page">
      <Link className="schoolwide-back-link" to="/groups">← All groups</Link>
      <header className="group-head">
        <div className="group-head__text">
          <p className="schoolwide-eyebrow">Test group</p>
          <h1>{group.name}</h1>
          {group.description && <p className="group-head__description">{group.description}</p>}
        </div>
        {!archived && (
          <div className="group-head__actions">
            <Button variant="secondary" onClick={() => navigate(`/groups/${id}/edit`)}>Edit</Button>
            <Button variant="danger" disabled={busy} onClick={archive}>Archive</Button>
          </div>
        )}
      </header>

      {notice && <div className="schoolwide-success" role="status">{notice}</div>}
      {error && <div className="schoolwide-alert" role="alert">{error}</div>}

      <section className="group-panel" aria-label="Group settings">
        <div className="group-controls">
          <div className="group-control">
            <span className="group-control__label">Enrollment</span>
            <div className="group-control__value">
              <StatusPill tone={!archived && !ended && group.enrollmentOpen ? 'success' : 'neutral'}>{enrollmentLabel}</StatusPill>
              {!archived && !ended && (
                <button
                  type="button"
                  className="group-inline-action"
                  disabled={busy}
                  onClick={() =>
                    group.enrollmentOpen
                      ? change({ enrollmentOpen: false }, 'Enrollment closed.')
                      : change({ enrollmentOpen: true }, 'Enrollment reopened.')
                  }
                >
                  {group.enrollmentOpen ? 'Close' : 'Reopen'}
                </button>
              )}
            </div>
          </div>
          <div className="group-control">
            <span className="group-control__label">Weekly emails</span>
            <div className="group-control__value">
              <StatusPill tone={weeklyOn ? 'success' : 'neutral'}>{weeklyOn ? 'On' : 'Paused'}</StatusPill>
              {!archived && !ended && (
                <button
                  type="button"
                  className="group-inline-action"
                  disabled={busy}
                  onClick={() =>
                    group.weeklyEnabled
                      ? change({ weeklyEnabled: false }, 'Weekly emails paused.')
                      : change({ weeklyEnabled: true }, 'Weekly emails resumed. Only the latest due week is sent; missed weeks are not backfilled.')
                  }
                >
                  {group.weeklyEnabled ? 'Pause' : 'Resume'}
                </button>
              )}
            </div>
          </div>
          <div className="group-control">
            <span className="group-control__label">Last email day</span>
            <div className="group-control__value">
              <span className="group-control__text">{formatLocalDay(group.emailEndDate)}</span>
              <span className="group-control__meta" title={group.timezone}>{timeZoneLabel(group.timezone)}</span>
            </div>
          </div>
        </div>
        {ended && (
          <p className="group-panel__hint">
            This group has ended. <Link to={`/groups/${id}/edit`}>Extend the last email day</Link> to reopen enrollment or resume weekly emails.
          </p>
        )}
        <div className="group-invite">
          <span className="group-control__label" id="group-invite-label">
            Invite link{beta && <span className="group-tag">Beta</span>}
          </span>
          <div className="group-invite__row">
            <input
              className="group-invite__url"
              aria-labelledby="group-invite-label"
              readOnly
              value={group.inviteUrl}
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button variant="secondary" onClick={copyLink} disabled={archived}>{copied ? 'Copied' : 'Copy link'}</Button>
          </div>
        </div>
      </section>

      <div className="group-metrics" role="group" aria-label="Totals">
        <Metric label="Members" value={group.counts.joined} onClick={() => openTab('members')} />
        <Metric label="Weekly emails on" value={group.counts.weeklyOptedIn} />
        <Metric label="Feedback responses" value={group.counts.responses} onClick={() => openTab('feedback')} />
        <Metric
          label="Failed emails"
          value={group.counts.failedEmails}
          tone={group.counts.failedEmails > 0 ? 'danger' : undefined}
          onClick={group.counts.failedEmails > 0 ? () => openTab('emails', 'failed') : undefined}
        />
      </div>

      <div className="group-tabs" role="tablist" aria-label="Group records">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`group-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="group-tab-panel"
            className={`group-tab${tab === t.id ? ' group-tab--active' : ''}`}
            onClick={() => openTab(t.id, t.id === 'emails' ? emailStatus : '')}
          >
            {t.label}
            {t.count && <span className="group-tab__count">{t.count(group)}</span>}
          </button>
        ))}
      </div>

      <div id="group-tab-panel" role="tabpanel" aria-labelledby={`group-tab-${tab}`}>
        {tab === 'members' && <MembersPanel group={group} />}
        {tab === 'feedback' && <FeedbackPanel group={group} />}
        {tab === 'emails' && <EmailsPanel group={group} status={emailStatus} onStatus={setEmailStatus} />}
      </div>
    </div>
  );
}

const TABS: { id: Tab; label: string; count?: (g: UserGroup) => number }[] = [
  { id: 'members', label: 'Members', count: (g) => g.counts.joined },
  { id: 'feedback', label: 'Feedback', count: (g) => g.counts.responses },
  { id: 'emails', label: 'Email log' },
];

type Tone = 'success' | 'danger' | 'warning' | 'neutral' | 'info';

function StatusPill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`group-pill group-pill--${tone}`}>{children}</span>;
}

function Metric({ label, value, tone, onClick }: { label: string; value: number; tone?: 'danger'; onClick?: () => void }) {
  const body = (
    <>
      <span className="group-metric__label">{label}</span>
      <span className="group-metric__value">{value.toLocaleString()}</span>
    </>
  );
  const className = `group-metric${tone ? ` group-metric--${tone}` : ''}`;
  return onClick ? (
    <button type="button" className={`${className} group-metric--link`} onClick={onClick}>{body}</button>
  ) : (
    <div className={className}>{body}</div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <span className="group-empty-cell">{children}</span>;
}

const DELIVERY_TONES: Record<DeliveryStatus, Tone> = {
  pending: 'info',
  sending: 'info',
  accepted: 'success',
  failed: 'danger',
  superseded: 'neutral',
  skipped: 'neutral',
};

function DeliveryPill({ status }: { status: DeliveryStatus }) {
  return <StatusPill tone={DELIVERY_TONES[status]}>{DELIVERY_STATUS_LABELS[status]}</StatusPill>;
}

function providerLabel(provider: string): string {
  const name = provider.replace('.com', '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function usePaged<T>(load: (offset: number) => Promise<T[]>, deps: unknown[]) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(
    async (offset: number) => {
      setLoading(true);
      try {
        const page = await load(offset);
        setItems((current) => (offset === 0 ? page : [...current, ...page]));
        setMore(page.length === PAGE);
        setError(null);
      } catch (reason) {
        setError(message(reason, 'Could not load data.'));
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps,
  );

  useEffect(() => {
    fetchPage(0);
  }, [fetchPage]);

  return { items, loading, more, error, loadMore: () => fetchPage(items.length) };
}

function MoreButton({ more, loading, onClick }: { more: boolean; loading: boolean; onClick: () => void }) {
  if (!more) return null;
  return (
    <div className="groups-more">
      <Button variant="secondary" disabled={loading} onClick={onClick}>{loading ? 'Loading…' : 'Load more'}</Button>
    </div>
  );
}

function weeklyStatus(m: GroupMember): { label: string; tone: Tone } {
  if (m.suppressedAt) return { label: `Stopped (${m.suppressionReason ?? 'bounce'})`, tone: 'danger' };
  if (m.unsubscribedAt) return { label: 'Unsubscribed', tone: 'neutral' };
  return m.weeklyOptIn ? { label: 'Opted in', tone: 'success' } : { label: 'Not opted in', tone: 'neutral' };
}

function MembersPanel({ group }: { group: UserGroup }) {
  const { items, loading, more, error, loadMore } = usePaged<GroupMember>(
    (offset) => groupsApi.members(group.id, offset, PAGE).then((r) => r.members),
    [group.id, group.updatedAt],
  );
  const tz = group.timezone;
  const columns: Column<GroupMember>[] = [
    {
      header: 'Member',
      accessor: (m) => (
        <div className="group-person">
          <strong>{m.name || m.email}</strong>
          <span className="groups-muted">{m.name ? `${m.email} · ` : ''}{providerLabel(m.provider)}</span>
        </div>
      ),
    },
    { header: 'Joined', accessor: (m) => <span className="group-date">{formatGroupMoment(m.joinedAt, tz)}</span> },
    {
      header: 'Weekly emails',
      accessor: (m) => {
        const status = weeklyStatus(m);
        return <StatusPill tone={status.tone}>{status.label}</StatusPill>;
      },
    },
    { header: 'Welcome email', accessor: (m) => (m.welcomeStatus ? <DeliveryPill status={m.welcomeStatus} /> : <Empty>Not queued</Empty>) },
    {
      header: 'Next email',
      accessor: (m) => (m.nextFeedbackEmailAt ? <span className="group-date">{formatGroupMoment(m.nextFeedbackEmailAt, tz)}</span> : <Empty>None scheduled</Empty>),
    },
    {
      header: 'Last sent',
      accessor: (m) =>
        m.lastAcceptedAt ? (
          <span className="group-date">
            {formatGroupMoment(m.lastAcceptedAt, tz, false)}
            <span className="groups-muted"> · {m.lastAcceptedKind === 'welcome' ? 'Welcome' : 'Weekly'}</span>
          </span>
        ) : (
          <Empty>Nothing yet</Empty>
        ),
    },
  ];
  if (items.some((m) => m.failure)) {
    columns.push({
      header: 'Problem',
      accessor: (m) =>
        m.failure ? (
          <span className="groups-error group-problem">{m.failure.error ?? `${DELIVERY_STATUS_LABELS[m.failure.status]}, no detail recorded`}</span>
        ) : null,
    });
  }
  return (
    <section>
      {error && <div className="schoolwide-alert" role="alert">{error}</div>}
      {loading && items.length === 0 ? (
        <div className="schoolwide-loading">Loading members…</div>
      ) : error ? null : (
        <DataTable columns={columns} data={items} emptyMessage="No one has joined yet. Share the invite link to get started." />
      )}
      <MoreButton more={more} loading={loading} onClick={loadMore} />
    </section>
  );
}

function FeedbackPanel({ group }: { group: UserGroup }) {
  const { items, loading, more, error, loadMore } = usePaged<GroupResponse>(
    (offset) => groupsApi.responses(group.id, offset, PAGE).then((r) => r.responses),
    [group.id],
  );
  const sections = groupResponsesByPeriod(items);
  return (
    <section>
      {error && <div className="schoolwide-alert" role="alert">{error}</div>}
      {loading && items.length === 0 && <div className="schoolwide-loading">Loading feedback…</div>}
      {!loading && !error && items.length === 0 && <div className="data-table__empty">No feedback yet. Responses appear here as members answer their emails.</div>}
      {sections.map((section) => (
        <div key={section.key} className="groups-response-section">
          <h2>{section.label} <span className="groups-muted">({section.responses.length})</span></h2>
          {section.responses.map((r) => (
            <article key={r.inviteId} className="groups-response">
              <header>
                <strong>{r.member.name || r.member.email}</strong>
                <span className="groups-muted">{r.member.name ? `${r.member.email} · ` : ''}{formatGroupMoment(r.submittedAt, group.timezone)}</span>
              </header>
              <dl>
                {r.items.map((item, i) => (
                  <div key={i}>
                    <dt>{item.prompt}</dt>
                    <dd>{item.answer || <span className="groups-muted">No answer</span>}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      ))}
      <MoreButton more={more} loading={loading} onClick={loadMore} />
    </section>
  );
}

function EmailsPanel({
  group,
  status,
  onStatus,
}: {
  group: UserGroup;
  status: DeliveryStatus | '';
  onStatus: (status: DeliveryStatus | '') => void;
}) {
  const { items, loading, more, error, loadMore } = usePaged<GroupDelivery>(
    (offset) => groupsApi.deliveries(group.id, status, offset, PAGE).then((r) => r.deliveries),
    [group.id, status],
  );
  const tz = group.timezone;
  const columns: Column<GroupDelivery>[] = [
    { header: 'Member', accessor: (d) => d.member.name || d.member.email },
    { header: 'Email', accessor: (d) => (d.kind === 'welcome' ? 'Welcome' : `Week ${d.period}`) },
    { header: 'Status', accessor: (d) => <DeliveryPill status={d.status} /> },
    { header: 'Due', accessor: (d) => <span className="group-date">{formatGroupMoment(d.dueAt, tz)}</span> },
    { header: 'Sent', accessor: (d) => (d.acceptedAt ? <span className="group-date">{formatGroupMoment(d.acceptedAt, tz)}</span> : <Empty>Not sent</Empty>) },
    { header: 'Attempts', accessor: (d) => <span className="group-number">{d.attempts}</span> },
    { header: 'Detail', accessor: (d) => d.error ?? <Empty>None</Empty> },
  ];
  return (
    <section>
      <div className="group-toolbar">
        <label className="group-filter">
          <span>Status</span>
          <select value={status} onChange={(e) => onStatus(e.target.value as DeliveryStatus | '')}>
            <option value="">All emails</option>
            {(Object.keys(DELIVERY_STATUS_LABELS) as DeliveryStatus[]).map((s) => (
              <option key={s} value={s}>{DELIVERY_STATUS_LABELS[s]}</option>
            ))}
          </select>
        </label>
        <p className="groups-muted">“Sent” means Gmail accepted the message. It doesn’t confirm it reached the inbox.</p>
      </div>
      {error && <div className="schoolwide-alert" role="alert">{error}</div>}
      {loading && items.length === 0 ? (
        <div className="schoolwide-loading">Loading email log…</div>
      ) : error ? null : (
        <DataTable columns={columns} data={items} emptyMessage={status ? 'No emails with this status.' : 'No emails yet.'} />
      )}
      <MoreButton more={more} loading={loading} onClick={loadMore} />
    </section>
  );
}
