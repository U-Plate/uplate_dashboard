import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { KeyRound, ChartNoAxesColumn } from 'lucide-react';
import { API_BASE_URL, API_ENVIRONMENT } from '../config';
import { getAdminKey } from '../utils/adminKey';
import './ProductPage.css';

type Row = Record<string, string | number | null>;
const schoolNames: Record<string, string> = {
  purdue: 'Purdue',
  uwmadison: 'UW–Madison',
  iubloomington: 'IU Bloomington',
  uiowa: 'University of Iowa',
  hopkins: 'Johns Hopkins',
  uiuc: 'UIUC',
  'iowa-state': 'Iowa State',
  'iu-indy': 'IU Indianapolis',
  unknown: 'Unknown',
};
type Report = {
  history?: {
    first: string;
    last: string;
    minimum: number;
    views: number | null;
    meals: number | null;
    funnel: { label: string; events: number | null }[];
    screens: Row[];
    features: Row[];
    methods: Row[];
    daily: Row[];
  } | null;
  schools: string[];
  segments?: Record<
    string,
    Pick<
      Report,
      | 'native'
      | 'web'
      | 'steps'
      | 'features'
      | 'screens'
      | 'paths'
      | 'actions'
      | 'activity'
    >
  >;
  asOf: number;
  days: number;
  timezone: string;
  minimum: number;
  native: number | null;
  web: number | null;
  entities: Row[];
  latest: Row[];
  interactions: Row[];
  activity: Row[];
  cohorts: Row[];
  steps: Row[];
  features: Row[];
  screens: Row[];
  paths: Row[];
  actions: Row[];
  traffic: Row[];
};
type Journey = {
  id: string;
  source: string;
  events: {
    at: number;
    event: string;
    detail: string;
    screen: string;
    ms?: number;
  }[];
};
const tabs = [
  'Acquisition',
  'Onboarding',
  'Features',
  'Screens',
  'Retention',
  'Journeys',
] as const;
const label = (s: string) => s.replaceAll('_', ' ');
const count = (n: number | null) =>
  n === null ? 'Hidden' : n.toLocaleString();
function cell(row: Row, key: string) {
  const [field, base] = key.split('/');
  const value = row[field];
  if (value === null) return 'Hidden';
  if (value === undefined && !base) return '—';
  if (base) {
    if (!row[base]) return '—';
    return Math.round((100 * Number(value ?? 0)) / Number(row[base])) + '%';
  }
  if (['median', 'active', 'p90'].includes(key))
    return value == null ? '—' : value + ' s';
  return typeof value === 'string'
    ? label(value)
    : Number(value ?? 0).toLocaleString();
}

function Table({
  title,
  note,
  rows,
  columns,
}: {
  title: string;
  note: string;
  rows: Row[];
  columns: Record<string, string>;
}) {
  const [sort, setSort] = useState({ key: '', asc: true });
  const [filter, setFilter] = useState('');
  const data = rows.filter((r) =>
    Object.values(r).some(
      (v) =>
        typeof v === 'string' &&
        label(v).toLowerCase().includes(filter.toLowerCase())
    )
  );
  if (sort.key)
    data.sort(
      (a, b) =>
        cell(a, sort.key).localeCompare(cell(b, sort.key), 'en', {
          numeric: true,
        }) * (sort.asc ? 1 : -1)
    );
  return (
    <section className="pa-block">
      <div className="pa-heading">
        <h2>{title}</h2>
        {rows.length > 6 && (
          <input
            type="search"
            aria-label={'Filter ' + title}
            placeholder="Filter rows"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
      </div>
      <p>{note}</p>
      {data.length ? (
        <div className="pa-scroll">
          <table>
            <thead>
              <tr>
                {Object.entries(columns).map(([key, name]) => (
                  <th
                    key={key}
                    aria-sort={
                      sort.key === key
                        ? sort.asc
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                  >
                    <button
                      onClick={() =>
                        setSort({ key, asc: sort.key !== key || !sort.asc })
                      }
                    >
                      {name}
                      {sort.key === key ? (sort.asc ? ' ↑' : ' ↓') : ''}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i}>
                  {Object.keys(columns).map((key) => {
                    const value = cell(row, key);
                    return (
                      <td key={key}>
                        {value.endsWith('%') && (
                          <span className="pa-meter" aria-hidden="true">
                            <i style={{ width: value }} />
                          </span>
                        )}
                        {value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="pa-empty">
          {filter
            ? 'No matching rows.'
            : 'No reportable activity for this period.'}
        </p>
      )}
    </section>
  );
}
class AccessDenied extends Error {}

async function load<T>(
  path: string,
  key: string,
  school: string,
  signal?: AbortSignal
): Promise<T> {
  if (!key && path === 'report')
    throw new AccessDenied(
      `Enter your admin key for the ${API_ENVIRONMENT} database to view this report.`
    );
  const res = await fetch(
    API_BASE_URL + '/product/' + path + '?school=' + encodeURIComponent(school),
    { headers: { Authorization: 'Bearer ' + key }, cache: 'no-store', signal }
  );
  if (res.status === 401)
    throw new AccessDenied(
      path === 'journeys'
        ? 'Check your journey key and try again.'
        : `Enter a valid admin key for the ${API_ENVIRONMENT} database to view this report.`
    );
  if (!res.ok)
    throw new Error(
      res.status === 404
        ? 'No report has been published for this school and environment yet.'
        : 'The report is temporarily unavailable.'
    );
  return res.json();
}
function Journeys({ timezone, school }: { timezone: string; school: string }) {
  const [rows, setRows] = useState<Journey[]>();
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!rows)
    return (
      <form
        className="pa-block"
        onSubmit={async (e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.namedItem(
            'access'
          ) as HTMLInputElement;
          const key = input.value;
          input.value = '';
          setBusy(true);
          setError('');
          try {
            setRows(
              (await load<{ journeys: Journey[] }>('journeys', key, school))
                .journeys
            );
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>Restricted journeys</h2>
        <p>
          Individual timelines use pseudonyms. Access is logged and the key is
          never saved.
        </p>
        <input
          type="password"
          name="access"
          aria-label="Journey key"
          autoComplete="off"
          required
          placeholder="Journey key"
        />{' '}
        <button disabled={busy} className="pa-cta">
          {busy ? 'Opening…' : 'View timelines'}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    );
  const row = rows[selected];
  return (
    <section className="pa-block">
      <div className="pa-heading">
        <h2>Recent journeys</h2>
        <button
          className="pa-cta"
          onClick={() => {
            setRows(undefined);
            setSelected(0);
          }}
        >
          Lock
        </button>
      </div>
      {!row ? (
        <p>No recent journeys.</p>
      ) : (
        <>
          <select
            aria-label="Journey"
            value={selected}
            onChange={(e) => setSelected(Number(e.target.value))}
          >
            {rows.map((j, i) => (
              <option key={j.id} value={i}>
                {label(j.source)} · {j.id}
              </option>
            ))}
          </select>
          <p>
            Last 120 recorded events in the reporting time zone. Gaps can
            include time away or missing telemetry.
          </p>
          <ol>
            {row.events.map((v, i) => (
              <li key={i}>
                <time>
                  {new Date(v.at).toLocaleString('en-US', {
                    timeZone: timezone,
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </time>
                <div>
                  <b>{label(v.event)}</b> {label(v.detail)}
                  <small>
                    {label(v.screen)}{' '}
                    {v.ms ? ' · ' + (v.ms / 1000).toFixed(1) + ' s' : ''}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
function HistoricalAnalytics({ history }: { history: Report['history'] }) {
  if (!history)
    return (
      <section className="pa-block pa-notice">
        <h2>No historical activity to show</h2>
        <p>
          Historical reports need at least 10 matching events in the last 90
          days. Try All schools or check again after the next daily export.
        </p>
      </section>
    );
  const date = (value: string) =>
    new Date(value + 'T00:00:00Z').toLocaleDateString('en-US', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    });
  const starts = history.funnel[0]?.events;
  const saves = history.funnel[2]?.events;
  return (
    <>
      <p>
        {date(history.first)} – {date(history.last)} · Available activity in the
        last 90 days
      </p>
      <div className="pa-summary">
        <div>
          <b>{count(history.views)}</b>Screen views
        </div>
        <div>
          <b>{count(history.meals)}</b>Meals logged
        </div>
        <p>
          Older Firebase events combine Beta and production. Counts include
          repeat actions. Nonzero counts below {history.minimum} are hidden.
        </p>
      </div>
      <section className="pa-block">
        <div className="pa-heading">
          <h2>Meal logging funnel</h2>
          {starts && saves ? (
            <strong>{Math.round((100 * saves) / starts)}% completed</strong>
          ) : null}
        </div>
        <p>
          Estimated from ordered actions in the same session and school. Saves
          without a matching start still count toward total meals.
        </p>
        <div className="pa-funnel">
          {history.funnel.map((row) => (
            <div className="pa-stage" key={row.label}>
              <span>{row.label}</span>
              <div aria-hidden="true">
                <i
                  style={{
                    width:
                      starts && row.events
                        ? (100 * row.events) / starts + '%'
                        : '0%',
                  }}
                />
              </div>
              <strong>{count(row.events)}</strong>
            </div>
          ))}
        </div>
      </section>
      <div className="pa-history-grid">
        <Table
          title="Screen popularity"
          note="Main tabs combines Home, Menu, Explore and Me. Some views had no screen name."
          rows={history.screens}
          columns={{ label: 'Screen', events: 'Views' }}
        />
        <Table
          title="Feature usage"
          note="Recorded actions and impressions. A suggestion shown does not imply it was selected."
          rows={history.features}
          columns={{ label: 'Event', events: 'Count' }}
        />
        <Table
          title="Meal logging methods"
          note="Method recorded when a meal was saved."
          rows={history.methods}
          columns={{ label: 'Method', events: 'Meals' }}
        />
        <Table
          title="Daily activity"
          note="Screen views and tracked feature events by reporting day."
          rows={history.daily}
          columns={{ label: 'Date', events: 'Events' }}
        />
      </div>
    </>
  );
}

export function ProductPage() {
  const [params, setParams] = useSearchParams();
  const historical = params.get('view') === 'history';
  const [tab, setTab] = useState<(typeof tabs)[number]>('Acquisition');
  const [school, setSchool] = useState('all');
  const [schools, setSchools] = useState<string[]>([]);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState<Error>();
  const [retry, refresh] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    load<Report>('report', getAdminKey(), school, c.signal)
      .then((data) => {
        if (c.signal.aborted) return;
        if (school === 'all') setSchools(data.schools);
        setReport(data);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e);
      });
    return () => c.abort();
  }, [retry, school]);
  const [source, selectSource] = useState('');
  const filterable = ['Onboarding', 'Features', 'Screens'].includes(tab);
  const segment = filterable ? report?.segments?.[source] : undefined;
  const r = report && segment ? { ...report, ...segment } : report;
  return (
    <div className="pa">
      <div className="pa-heading">
        <h1>Product analytics</h1>
        <label>
          School{' '}
          <select
            value={school}
            onChange={(event) => {
              setReport(undefined);
              setError(undefined);
              selectSource('');
              setSchool(event.target.value);
            }}
          >
            <option value="all">All schools</option>
            {schools.map((code) => (
              <option key={code} value={code}>
                {schoolNames[code] ?? label(code)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <section className="pa-block pa-notice" role="alert">
          {error instanceof AccessDenied ? (
            <KeyRound aria-hidden="true" />
          ) : (
            <ChartNoAxesColumn aria-hidden="true" />
          )}
          <h2>
            {error instanceof AccessDenied
              ? 'Admin key required'
              : 'Report unavailable'}
          </h2>
          <p>
            {error instanceof TypeError
              ? 'Could not reach the reporting service. Check your connection and try again.'
              : error.message}
          </p>
          {error instanceof AccessDenied && (
            <Link
              to="/"
              state={{ fromProduct: true, historical }}
              className="pa-cta"
            >
              Enter admin key
            </Link>
          )}
          <button
            className={error instanceof AccessDenied ? 'pa-retry' : 'pa-cta'}
            onClick={() => {
              setError(undefined);
              refresh(retry + 1);
            }}
          >
            Retry
          </button>
        </section>
      ) : !r ? (
        <p role="status">Loading activity…</p>
      ) : (
        <>
          <div className="pa-mode" role="group" aria-label="Analytics view">
            <button aria-pressed={!historical} onClick={() => setParams({})}>
              Current reports
            </button>
            <button
              aria-pressed={historical}
              onClick={() => setParams({ view: 'history' })}
            >
              Historical analytics
            </button>
          </div>
          {historical ? (
            <HistoricalAnalytics key={school} history={report?.history} />
          ) : (
            <>
              <p>
                {r.days} days ending{' '}
                {new Date(r.asOf - 1).toLocaleDateString('en-US', {
                  dateStyle: 'long',
                  timeZone: r.timezone,
                })}{' '}
                · {r.timezone}
              </p>
              {filterable && (
                <label>
                  First app source{' '}
                  <select
                    value={source}
                    onChange={(e) => selectSource(e.target.value)}
                  >
                    <option value="">All sources</option>
                    {Object.keys(report?.segments ?? {})
                      .sort()
                      .map((s) => (
                        <option key={s} value={s}>
                          {label(s)}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <div className="pa-summary">
                <div>
                  <b>{count(r.native)}</b>Native users
                </div>
                <div>
                  <b>{count(r.web)}</b>Web onboarding users
                </div>
                <p>
                  Only measured activity is included. Counts below {r.minimum}{' '}
                  are hidden. Anonymous sessions can represent repeat visitors.
                </p>
              </div>
              <nav aria-label="Reports">
                {tabs.map((t) => (
                  <button
                    aria-pressed={tab === t}
                    key={t}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </nav>
              <div key={tab + source}>
                {tab === 'Acquisition' && (
                  <>
                    <Table
                      title="First app visit by source"
                      note="First verified touch within seven days before launch, including confirmed first-session links. Returning accounts are separate. Activation requires a full 24 hours of observation."
                      rows={r.cohorts}
                      columns={{
                        source: 'Source',
                        people: 'People',
                        setup: 'Setup',
                        webSetup: 'Web setup',
                        ready: 'App ready',
                        assisted: 'Multiple sources',
                        eligible24: 'Eligible',
                        activated: 'Activated',
                        'activated/eligible24': '24h rate',
                      }}
                    />
                    <Table
                      title="What people did on day one"
                      note="People can appear in more than one column. Discovery requires a loaded menu followed by a detail or favorite in the same session."
                      rows={r.cohorts}
                      columns={{
                        source: 'Source',
                        discovery: 'Discovery',
                        logging: 'Logged food',
                        social: 'Social',
                      }}
                    />
                    <Table
                      title="Invites by group, competition or sender"
                      note="Primary sources that meet the reporting threshold. Friend and referral senders are pseudonymous."
                      rows={r.entities ?? []}
                      columns={{
                        source: 'Type',
                        entity: 'Source',
                        people: 'People',
                        ready: 'Ready',
                        activated: 'Activated',
                        'activated/eligible24': '24h rate',
                        'd7/eligible7d': 'D7',
                      }}
                    />
                    <Table
                      title="Last eligible invitation"
                      note="Alternative credit for the same people. Do not add these counts to first-touch totals."
                      rows={r.latest ?? []}
                      columns={{
                        source: 'Source',
                        people: 'People',
                        activated: 'Activated',
                        'd7/eligible7d': 'D7',
                      }}
                    />
                    <Table
                      title="Verified invitation activity"
                      note="Includes later engagement by measured app users. A claim can be a group membership or a confirmed invitation handoff."
                      rows={r.interactions ?? []}
                      columns={{
                        source: 'Source',
                        claimed: 'Claimed',
                        opened: 'Acknowledged',
                        joined: 'Joined competition',
                      }}
                    />
                    {school === 'all' && (
                      <Table
                        title="Website traffic"
                        note="All schools. These are page-level counts across invite and marketing sites. Repeat visits are included."
                        rows={r.traffic}
                        columns={{
                          source: 'Site',
                          stage: 'Action',
                          hits: 'Count',
                        }}
                      />
                    )}
                  </>
                )}
                {tab === 'Onboarding' && (
                  <Table
                    title="Setup and returning flows"
                    note="Arrivals, advances and backs count distinct people. A person can do both. Last step counts incomplete attempts with no further step after 24 hours. Optional steps have different audiences."
                    rows={r.steps}
                    columns={{
                      flow: 'Flow',
                      step: 'Step',
                      attempts: 'Attempts',
                      arrived: 'Arrived',
                      advance: 'Advanced',
                      back: 'Went back',
                      skipped: 'Skipped',
                      lastObserved: 'Last step ≥24h',
                      median: 'Median',
                      p90: '90th percentile',
                      'advance/arrived': 'Advance rate',
                    }}
                  />
                )}
                {tab === 'Features' && (
                  <>
                    <Table
                      title="Feature adoption"
                      note="Exposure requires 50% visibility for a second or a direct interaction. Counts include other entry points. Repeat means a second successful day within seven days."
                      rows={r.features}
                      columns={{
                        feature: 'Feature',
                        eligible: 'Eligible',
                        unseen: 'Unseen',
                        exposed: 'Exposed',
                        ignored: 'Exposed, no open',
                        opened: 'Opened',
                        result: 'Saw result',
                        success: 'Completed',
                        repeat: 'Repeated',
                        cancelled: 'Cancelled',
                      }}
                    />
                    <Table
                      title="Core actions"
                      note="Native people with and without each recorded action. Availability varies by release and account."
                      rows={r.activity ?? []}
                      columns={{
                        action: 'Action',
                        people: 'Used',
                        without: 'No observed use',
                      }}
                    />
                    <Table
                      title="Actions"
                      note="Distinct people per event and outcome."
                      rows={r.actions}
                      columns={{
                        event: 'Event',
                        detail: 'Context',
                        people: 'People',
                      }}
                    />
                  </>
                )}
                {tab === 'Screens' && (
                  <>
                    <Table
                      title="Foreground time per visit"
                      note="Time under another route or in the background is excluded. Active time stops after a minute without interaction."
                      rows={r.screens}
                      columns={{
                        screen: 'Screen',
                        people: 'People',
                        visits: 'Visits',
                        median: 'Median',
                        p90: '90th percentile',
                        active: 'Median active',
                        endings: 'Last in session',
                        'endings/sessions': 'Exit share',
                      }}
                    />
                    <Table
                      title="Common transitions"
                      note="Consecutive visits within the same session."
                      rows={r.paths}
                      columns={{
                        origin: 'From',
                        destination: 'To',
                        people: 'People',
                      }}
                    />
                  </>
                )}
                {tab === 'Retention' && (
                  <Table
                    title="Return on a specific day"
                    note="Each rate uses only people whose full return day has passed. A dash indicates an unavailable denominator."
                    rows={r.cohorts}
                    columns={{
                      source: 'Source',
                      eligible1d: 'Eligible D1',
                      'd1/eligible1d': 'D1',
                      eligible7d: 'Eligible D7',
                      'd7/eligible7d': 'D7',
                      eligible30d: 'Eligible D30',
                      'd30/eligible30d': 'D30',
                    }}
                  />
                )}
                {tab === 'Journeys' && (
                  <Journeys
                    key={school}
                    school={school}
                    timezone={r.timezone}
                  />
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
