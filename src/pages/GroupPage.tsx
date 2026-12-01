import { useCallback, useEffect, useState } from 'react';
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
  GROUP_STATE_LABELS,
  formatGroupDate,
  formatLocalDay,
  groupResponsesByPeriod,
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

  return (
    <div className="schoolwide-page schoolwide-page--detail">
      <Link className="schoolwide-back-link" to="/groups">← All groups</Link>
      <header className="schoolwide-header">
        <div>
          <p className="schoolwide-eyebrow">Test group</p>
          <h1>{group.name}</h1>
          {group.description && <p>{group.description}</p>}
          <p>
            <span className={`groups-state groups-state--${group.state}`}>{GROUP_STATE_LABELS[group.state]}</span>{' '}
            · Emails through {formatLocalDay(group.emailEndDate)} ({group.timezone})
            {!group.weeklyEnabled && !archived ? ' · Weekly emails paused' : ''}
          </p>
        </div>
        {!archived && (
          <Button variant="secondary" onClick={() => navigate(`/groups/${id}/edit`)}>Edit</Button>
        )}
      </header>

      {notice && <div className="schoolwide-success" role="status">{notice}</div>}
      {error && <div className="schoolwide-alert" role="alert">{error}</div>}

      <section className="groups-invite" aria-label="Invite link">
        <code>{group.inviteUrl}</code>
        <Button onClick={copyLink} disabled={archived}>{copied ? 'Copied' : 'Copy invite link'}</Button>
      </section>

      <dl className="groups-stats">
        <div><dt>Joined group</dt><dd>{group.counts.joined}</dd></div>
        <div><dt>Weekly emails on</dt><dd>{group.counts.weeklyOptedIn}</dd></div>
        <div><dt>Feedback responses</dt><dd>{group.counts.responses}</dd></div>
        <div><dt>Failed emails</dt><dd>{group.counts.failedEmails}</dd></div>
      </dl>

      {!archived && (
        <div className="groups-actions">
          {group.weeklyEnabled ? (
            <Button variant="secondary" disabled={busy} onClick={() => change({ weeklyEnabled: false }, 'Weekly emails paused.')}>Pause weekly emails</Button>
          ) : (
            <Button variant="secondary" disabled={busy || ended} onClick={() => change({ weeklyEnabled: true }, 'Weekly emails resumed. At most the latest due week is sent; missed weeks are not backfilled.')}>Resume weekly emails</Button>
          )}
          {group.enrollmentOpen && !ended ? (
            <Button variant="secondary" disabled={busy} onClick={() => change({ enrollmentOpen: false }, 'Enrollment closed.')}>Close enrollment</Button>
          ) : (
            <Button variant="secondary" disabled={busy || ended} onClick={() => change({ enrollmentOpen: true }, 'Enrollment reopened.')}>Reopen enrollment</Button>
          )}
          <Button variant="danger" disabled={busy} onClick={archive}>Archive group</Button>
          {ended && <p className="groups-muted">This group has ended. Extend the end date (Edit) before resuming.</p>}
        </div>
      )}

      <div className="groups-tabs" role="tablist">
        {(['members', 'feedback', 'emails'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`groups-tab${tab === t ? ' groups-tab--active' : ''}`} onClick={() => setTab(t)}>
            {t === 'members' ? 'Members' : t === 'feedback' ? 'Feedback' : 'Email log'}
          </button>
        ))}
      </div>

      {tab === 'members' && <MembersPanel group={group} />}
      {tab === 'feedback' && <FeedbackPanel group={group} />}
      {tab === 'emails' && <EmailsPanel group={group} />}
    </div>
  );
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

function weeklyLabel(m: GroupMember): string {
  if (m.suppressedAt) return `Stopped (${m.suppressionReason ?? 'bounce'})`;
  if (m.unsubscribedAt) return 'Unsubscribed';
  return m.weeklyOptIn ? 'Opted in' : 'Not opted in';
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
        <div>
          <strong>{m.name || '—'}</strong>
          <div className="groups-muted">{m.email}</div>
        </div>
      ),
    },
    { header: 'Signed in with', accessor: (m) => m.provider.replace('.com', '') },
    { header: 'Joined group', accessor: (m) => formatGroupDate(m.joinedAt, tz, true) },
    { header: 'Weekly emails', accessor: weeklyLabel },
    { header: 'Welcome', accessor: (m) => (m.welcomeStatus ? DELIVERY_STATUS_LABELS[m.welcomeStatus] : '—') },
    { header: 'Next feedback email', accessor: (m) => formatGroupDate(m.nextFeedbackEmailAt, tz, true) },
    { header: 'Last sent', accessor: (m) => (m.lastAcceptedAt ? `${formatGroupDate(m.lastAcceptedAt, tz)} (${m.lastAcceptedKind})` : '—') },
    {
      header: 'Problem',
      accessor: (m) => (m.failure ? <span className="groups-error">{DELIVERY_STATUS_LABELS[m.failure.status]}: {m.failure.error ?? 'unknown'}</span> : '—'),
    },
  ];
  return (
    <section>
      {error && <div className="schoolwide-alert" role="alert">{error}</div>}
      {loading && items.length === 0 ? (
        <div className="schoolwide-loading">Loading members…</div>
      ) : error ? null : (
        <DataTable columns={columns} data={items} emptyMessage="No one has joined yet. Share the invite link." />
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
      {!loading && !error && items.length === 0 && <div className="data-table__empty">No feedback yet.</div>}
      {sections.map((section) => (
        <div key={section.key} className="groups-response-section">
          <h2>{section.label} <span className="groups-muted">({section.responses.length})</span></h2>
          {section.responses.map((r) => (
            <article key={r.inviteId} className="groups-response">
              <header>
                <strong>{r.member.name || r.member.email}</strong>
                <span className="groups-muted">{r.member.name ? `${r.member.email} · ` : ''}{formatGroupDate(r.submittedAt, group.timezone, true)}</span>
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

function EmailsPanel({ group }: { group: UserGroup }) {
  const [status, setStatus] = useState<DeliveryStatus | ''>('');
  const { items, loading, more, error, loadMore } = usePaged<GroupDelivery>(
    (offset) => groupsApi.deliveries(group.id, status, offset, PAGE).then((r) => r.deliveries),
    [group.id, status],
  );
  const tz = group.timezone;
  const columns: Column<GroupDelivery>[] = [
    { header: 'Member', accessor: (d) => d.member.name || d.member.email },
    { header: 'Email', accessor: (d) => (d.kind === 'welcome' ? 'Welcome' : `Week ${d.period}`) },
    { header: 'Status', accessor: (d) => DELIVERY_STATUS_LABELS[d.status] },
    { header: 'Due', accessor: (d) => formatGroupDate(d.dueAt, tz, true) },
    { header: 'Attempts', accessor: 'attempts' },
    { header: 'Sent', accessor: (d) => formatGroupDate(d.acceptedAt, tz, true) },
    { header: 'Detail', accessor: (d) => d.error ?? '—' },
  ];
  return (
    <section>
      <label className="groups-filter">
        Status{' '}
        <select value={status} onChange={(e) => setStatus(e.target.value as DeliveryStatus | '')}>
          <option value="">All</option>
          {(Object.keys(DELIVERY_STATUS_LABELS) as DeliveryStatus[]).map((s) => (
            <option key={s} value={s}>{DELIVERY_STATUS_LABELS[s]}</option>
          ))}
        </select>
      </label>
      <p className="groups-muted">“Sent” means the email provider accepted the message. It does not confirm inbox delivery.</p>
      {error && <div className="schoolwide-alert" role="alert">{error}</div>}
      {loading && items.length === 0 ? (
        <div className="schoolwide-loading">Loading email log…</div>
      ) : error ? null : (
        <DataTable columns={columns} data={items} emptyMessage="No emails yet." />
      )}
      <MoreButton more={more} loading={loading} onClick={loadMore} />
    </section>
  );
}
