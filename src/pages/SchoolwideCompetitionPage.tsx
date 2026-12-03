import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { schoolwideCompetitionsApi } from '../api/schoolwideCompetitions';
import { Button } from '../components/Button';
import { DataTable, type Column } from '../components/DataTable';
import { FormField } from '../components/FormField';
import type { SchoolwideCompetition, SchoolwideCompetitionParticipant } from '../constants';
import './SchoolwideCompetitions.css';

const joinedFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const statusLabel: Record<SchoolwideCompetition['status'], string> = {
  waitingForPlayers: 'Upcoming',
  active: 'Active',
  completed: 'Completed',
};

export function SchoolwideCompetitionPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [competition, setCompetition] = useState<SchoolwideCompetition | null>(null);
  const [participants, setParticipants] = useState<SchoolwideCompetitionParticipant[]>([]);
  const [selected, setSelected] = useState<SchoolwideCompetitionParticipant | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [emailAttempt, setEmailAttempt] = useState(0);
  const [channel, setChannel] = useState<'notification' | 'email'>('email');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    setCompetition(null);
    setError(null);
    setSelected(null);
    async function refresh() {
      if (inFlight || document.visibilityState === 'hidden') return;
      inFlight = true;
      try {
        const response = await schoolwideCompetitionsApi.get(id);
        if (cancelled) return;
        setCompetition(response.competition);
        setParticipants(response.participants.sort((a, b) => b.score - a.score));
        setRefreshError(null);
      } catch (reason) {
        if (!cancelled) setRefreshError(reason instanceof Error ? reason.message : 'Could not refresh scores.');
      } finally {
        inFlight = false;
      }
    }
    setRefreshError(null);
    void refresh();
    const interval = window.setInterval(() => { void refresh(); }, 15_000);
    const onVisible = () => { void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [id]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    schoolwideCompetitionsApi.getEmail(id, selected.username)
      .then(response => {
        if (cancelled) return;
        setEmail(response.email);
        setEmailStatus('loaded');
      })
      .catch(() => { if (!cancelled) setEmailStatus('error'); });
    return () => { cancelled = true; };
  }, [id, selected, emailAttempt]);

  function selectParticipant(participant: SchoolwideCompetitionParticipant) {
    if (status === 'sending') return;
    setSelected(participant);
    setStatus('idle');
    setTitle('');
    setMessage('');
    setError(null);
    setEmail(null);
    setEmailStatus('loading');
    setEmailAttempt(value => value + 1);
  }

  async function notify(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || status === 'sending' || !title.trim() || !message.trim()) return;
    if (channel === 'email' && (emailStatus !== 'loaded' || !email)) return;
    setStatus('sending');
    setError(null);
    try {
      if (channel === 'email') {
        await schoolwideCompetitionsApi.email(id, selected.username, title.trim(), message.trim());
      } else {
        await schoolwideCompetitionsApi.notify(id, selected.username, title.trim(), message.trim());
      }
      setStatus('sent');
      setTitle('');
      setMessage('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Message could not be sent.');
      setStatus('idle');
    }
  }

  const isPhotoCompetition = competition?.scoringType === 'approvedPhotos';
  const activityCount = (participant: SchoolwideCompetitionParticipant) => isPhotoCompetition ? participant.approvedPhotos ?? participant.score : participant.daysLogged;

  const columns: Column<SchoolwideCompetitionParticipant>[] = [
    {
      header: 'Participant',
      accessor: (row) => (
        <div className="schoolwide-participant">
          <strong>{row.name}</strong>
          <div className="schoolwide-handle">
            @{row.username}
            {row.anonymous && <span className="schoolwide-privacy-label">Anonymous publicly</span>}
          </div>
        </div>
      ),
    },
    {
      header: isPhotoCompetition ? 'Approved photos' : 'Days logged',
      accessor: (row) => <strong className="schoolwide-data-value">{activityCount(row).toLocaleString()}</strong>,
    },
    { header: 'Joined', accessor: (row) => row.joinedAt ? joinedFormatter.format(new Date(row.joinedAt)) : 'Unknown' },
    { header: 'Score', accessor: (row) => <strong className="schoolwide-data-value">{row.score.toFixed(0)}</strong> },
  ];

  if (!competition && !error && !refreshError) {
    return (
      <div className="schoolwide-page" aria-label="Loading competition">
        <div className="schoolwide-detail-skeleton schoolwide-detail-skeleton--back" />
        <div className="schoolwide-detail-skeleton schoolwide-detail-skeleton--hero" />
        <div className="schoolwide-detail-skeleton schoolwide-detail-skeleton--table" />
      </div>
    );
  }

  if (!competition) {
    return (
      <div className="schoolwide-page">
        <button className="schoolwide-back-link" type="button" onClick={() => navigate('/school-competitions')}>
          <span aria-hidden="true">←</span> Schoolwide competitions
        </button>
        <div className="schoolwide-alert" role="alert">{error || refreshError}</div>
      </div>
    );
  }

  const loggingParticipants = participants.filter((participant) => activityCount(participant) > 0).length;
  const competitionWindow = `${dateFormatter.format(new Date(competition.startDate))} – ${dateFormatter.format(new Date(competition.endDate))}`;

  return (
    <article className="schoolwide-page schoolwide-page--detail">
      <button className="schoolwide-back-link" type="button" onClick={() => navigate('/school-competitions')}>
        <span aria-hidden="true">←</span> Schoolwide competitions
      </button>

      <header className="schoolwide-competition-hero">
        <div className="schoolwide-competition-hero__topline">
          <span className={`schoolwide-status schoolwide-status--${competition.status}`}>
            <span className="schoolwide-status__dot" aria-hidden="true" />
            {statusLabel[competition.status]}
          </span>
          <Button variant="secondary" onClick={() => navigate(`/school-competitions/${id}/edit`)}>Edit competition</Button>
        </div>
        <div className="schoolwide-competition-identity">
          {competition.logo && (
            <img
              className="schoolwide-competition-identity__logo"
              src={competition.logo}
              alt={`${competition.name} logo`}
            />
          )}
          <div className="schoolwide-competition-hero__heading">
            <p className="schoolwide-eyebrow">{isPhotoCompetition ? 'Campus photo competition' : 'Campus macro competition'}</p>
            <h1>{competition.name}</h1>
            <p className="schoolwide-competition-hero__prize"><span>Prize</span>{competition.prize}</p>
          </div>
        </div>
        <dl className="schoolwide-overview">
          <div>
            <dt>Competition window</dt>
            <dd>{competitionWindow}</dd>
          </div>
          <div>
            <dt>Enrollment opened</dt>
            <dd>{dateFormatter.format(new Date(competition.joinDate))}</dd>
          </div>
          <div>
            <dt>Participants</dt>
            <dd>{competition.participantCount.toLocaleString()}</dd>
          </div>
          <div>
            <dt>{isPhotoCompetition ? 'Contributing photos' : 'Logging meals'}</dt>
            <dd>{loggingParticipants.toLocaleString()} <small>of {competition.participantCount.toLocaleString()}</small></dd>
          </div>
          <div>
            <dt>Live scores updated</dt>
            <dd>{competition.leaderboardUpdatedAt ? joinedFormatter.format(new Date(competition.leaderboardUpdatedAt)) : 'Not yet'}</dd>
          </div>
        </dl>
      </header>

      {isPhotoCompetition && (
        <div className="schoolwide-note">
          One point for filling an empty dining hall food photo slot during the competition. The slot must be empty at submission and approval. Replacements earn no new points; original contributors keep theirs. Tied leaders share first place. Scores refresh automatically every 15 seconds.
          {' '}<button type="button" className="schoolwide-text-button" onClick={() => navigate('/food-photos')}>Review food photos →</button>
        </div>
      )}

      <section className="schoolwide-participants-panel" aria-labelledby="participants-heading">
        <div className="schoolwide-section-heading">
          <div>
            <p className="schoolwide-eyebrow">Roster</p>
            <h2 id="participants-heading">Participants</h2>
            <p>Select a participant to review their activity, send an email, or notify their device.</p>
          </div>
          <span className="schoolwide-section-count">{participants.length.toLocaleString()} total</span>
        </div>
        <DataTable
          columns={columns}
          data={participants}
          onRowClick={selectParticipant}
          actions={(row) => (
            <Button
              variant="secondary"
              disabled={status === 'sending'}
              onClick={() => selectParticipant(row)}
            >
              Contact
            </Button>
          )}
          emptyMessage="No one has joined this competition yet."
        />
      </section>

      {selected && (
        <section className="schoolwide-contact" aria-live="polite" aria-labelledby="selected-participant-heading">
          <aside className="schoolwide-contact__person">
            <div className="schoolwide-contact__heading">
              <div className="schoolwide-contact__avatar" aria-hidden="true">
                {selected.name.trim().charAt(0).toUpperCase() || '?'}
              </div>
              <div>
                <p className="schoolwide-eyebrow">Selected participant</p>
                <h2 id="selected-participant-heading">{selected.name}</h2>
                <span>@{selected.username}</span>
              </div>
            </div>
            <dl className="schoolwide-contact__facts">
              <div>
                <dt>Email</dt>
                <dd>
                  {emailStatus === 'loading' ? 'Looking up email…' : emailStatus === 'error' ? (
                    <><span>Email lookup failed. </span><button type="button" className="schoolwide-text-button" onClick={() => { setEmailStatus('loading'); setEmailAttempt(value => value + 1); }}>Retry</button></>
                  ) : email ? <a href={`mailto:${email}`}>{email}</a> : 'No email on this account'}
                </dd>
              </div>
              <div>
                <dt>Joined</dt>
                <dd>{selected.joinedAt ? joinedFormatter.format(new Date(selected.joinedAt)) : 'Unknown'}</dd>
              </div>
              <div>
                <dt>{isPhotoCompetition ? 'Approved photos' : 'Meal logging'}</dt>
                <dd>{activityCount(selected)} {isPhotoCompetition ? 'approved' : selected.daysLogged === 1 ? 'day' : 'days'}</dd>
              </div>
              <div>
                <dt>Leaderboard identity</dt>
                <dd>{selected.anonymous ? 'Anonymous' : 'Public'}</dd>
              </div>
            </dl>
          </aside>
          <form className="schoolwide-notify" onSubmit={notify}>
            <div>
              <p className="schoolwide-eyebrow">Contact participant</p>
              <h2>Message {selected.name}</h2>
              <p>{channel === 'email' ? 'Send competition or prize information to this participant’s account email, including Apple private relay addresses.' : 'Send competition or prize information to this participant’s device.'}</p>
            </div>
            <fieldset disabled={status === 'sending'}>
              <legend>Send via</legend>
              <label><input type="radio" name="contact-channel" checked={channel === 'email'} onChange={() => { setChannel('email'); setStatus('idle'); setError(null); }} /> Email</label>{' '}
              <label><input type="radio" name="contact-channel" checked={channel === 'notification'} onChange={() => { setChannel('notification'); setStatus('idle'); setError(null); }} /> Device notification</label>
            </fieldset>
            <fieldset disabled={status === 'sending'}>
              <FormField label={channel === 'email' ? 'Subject' : 'Notification title'} type="text" value={title} onChange={(value) => { setTitle(String(value)); setStatus('idle'); }} required />
              <FormField label="Message" type="textarea" value={message} onChange={(value) => { setMessage(String(value)); setStatus('idle'); }} required />
            </fieldset>
            {status === 'sent' && <div className="schoolwide-success">{channel === 'email' ? 'Email submitted for delivery' : 'Notification sent'} to {selected.name}.</div>}
            <div className="schoolwide-notify__actions">
              <button className="schoolwide-text-button" type="button" disabled={status === 'sending'} onClick={() => setSelected(null)}>Close</button>
              <Button type="submit" disabled={status === 'sending' || !title.trim() || !message.trim() || (channel === 'email' && (emailStatus !== 'loaded' || !email))}>{status === 'sending' ? 'Sending…' : channel === 'email' ? 'Send email' : 'Send notification'}</Button>
            </div>
          </form>
        </section>
      )}
      {(error || refreshError) && <div className="schoolwide-alert" role="alert">{error || refreshError}</div>}
    </article>
  );
}
