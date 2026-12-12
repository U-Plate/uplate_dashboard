import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  aiFeedbackApi,
  type AiFeedbackKind,
  type AiFeedbackMeal,
  type AiFeedbackReport,
} from '../api/aiFeedback';
import { formatAbsolute, formatRelative } from '../utils/formatTime';
import './AiFeedbackPage.css';

/**
 * Beta testers' reports on Plate Scan and suggested meals: what they said was
 * wrong, what they expected, the meal the AI produced, and for a scan the
 * photo. Read-only; the button and this page are temporary for the beta.
 */

type KindFilter = 'all' | AiFeedbackKind;

const KIND_LABEL: Record<AiFeedbackKind, string> = {
  plateScan: 'Plate scan',
  mealSuggestion: 'Meal idea',
};

const KIND_FILTERS: { value: KindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'plateScan', label: 'Plate scans' },
  { value: 'mealSuggestion', label: 'Meal ideas' },
];

const Chevron: React.FC<{ expanded: boolean }> = ({ expanded }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    style={{
      transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
      transition: 'transform 180ms ease',
    }}
  >
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const tester = (r: AiFeedbackReport): string =>
  r.username ? `@${r.username}` : r.name ?? 'Unknown account';

const preview = (r: AiFeedbackReport): string => r.whatsWrong || r.expected || '—';

/** "620 cal · 38g protein", skipping values the menu didn't report (-1). */
const macros = (m: { calories?: number; protein?: number; carbs?: number; fat?: number }) =>
  [
    m.calories != null && m.calories >= 0 ? `${Math.round(m.calories)} cal` : null,
    m.protein != null && m.protein >= 0 ? `${Math.round(m.protein)}g protein` : null,
    m.carbs != null && m.carbs >= 0 ? `${Math.round(m.carbs)}g carbs` : null,
    m.fat != null && m.fat >= 0 ? `${Math.round(m.fat)}g fat` : null,
  ]
    .filter(Boolean)
    .join(' · ');

const servings = (n: number | undefined): string => {
  if (n == null) return '—';
  const rounded = Math.round(n * 100) / 100;
  return `${rounded} serving${rounded === 1 ? '' : 's'}`;
};

const Answer: React.FC<{ question: string; answer: string }> = ({ question, answer }) => (
  <div className="aif-detail__answer">
    <p className="aif-detail__question">{question}</p>
    <p className={`aif-detail__response${answer ? '' : ' aif-detail__response--empty'}`}>
      {answer || 'Left blank'}
    </p>
  </div>
);

const MealSummary: React.FC<{ meal: AiFeedbackMeal | null }> = ({ meal }) => {
  if (!meal) return <p className="aif-detail__muted">The meal couldn't be read.</p>;
  const foods = meal.foods ?? [];
  const where = [meal.diningHall, meal.mealTime].filter(Boolean).join(' · ');
  return (
    <div className="aif-meal">
      <div className="aif-meal__head">
        <p className="aif-meal__name">{meal.name || 'Unnamed meal'}</p>
        {where && <p className="aif-meal__where">{where}</p>}
        <p className="aif-meal__totals">{macros(meal)}</p>
      </div>
      {foods.length > 0 && (
        <table className="aif-meal__foods">
          <thead>
            <tr>
              <th>Food</th>
              <th>Amount</th>
              <th>Per serving</th>
            </tr>
          </thead>
          <tbody>
            {foods.map((f, i) => (
              <tr key={`${f.id ?? f.name}-${i}`}>
                <td>{f.name ?? f.id ?? '—'}</td>
                <td>
                  {servings(f.quantity)}
                  {f.servingSize ? <span className="aif-meal__serving"> of {f.servingSize}</span> : null}
                </td>
                <td>{macros(f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <details className="aif-meal__raw">
        <summary>Raw meal data</summary>
        <pre>{JSON.stringify(meal, null, 2)}</pre>
      </details>
    </div>
  );
};

/** The scanned photo, linking to full size; a note instead if it won't load. */
const ReportPhoto: React.FC<{ id: string }> = ({ id }) => {
  const [failed, setFailed] = useState(false);
  const url = aiFeedbackApi.photoUrl(id);
  if (failed) {
    return <div className="aif-photo aif-photo--missing">Photo couldn't be loaded.</div>;
  }
  return (
    <a className="aif-photo" href={url} target="_blank" rel="noreferrer" title="Open full size">
      <img src={url} alt="The plate the tester scanned" loading="lazy" onError={() => setFailed(true)} />
    </a>
  );
};

const ReportItem: React.FC<{
  report: AiFeedbackReport;
  expanded: boolean;
  onToggle: () => void;
}> = ({ report, expanded, onToggle }) => (
  <li className={`aif-item${expanded ? ' aif-item--expanded' : ''}`}>
    <div
      className="aif-item__row"
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle();
        }
      }}
      aria-expanded={expanded}
      tabIndex={0}
      role="button"
    >
      <div className="aif-item__cell aif-item__cell--kind">
        <span className={`aif-pill aif-pill--${report.kind}`}>{KIND_LABEL[report.kind] ?? report.kind}</span>
      </div>
      <div className="aif-item__cell aif-item__cell--preview">
        <p className="aif-preview">{preview(report)}</p>
      </div>
      <div className="aif-item__cell aif-item__cell--tester">
        <span className="aif-tester">{tester(report)}</span>
      </div>
      <div className="aif-item__cell aif-item__cell--time">
        <span className="aif-time" title={formatAbsolute(report.createdAt)}>
          {formatRelative(report.createdAt)}
        </span>
      </div>
      <div className="aif-item__cell aif-item__cell--chevron" aria-hidden>
        <Chevron expanded={expanded} />
      </div>
    </div>
    {expanded && (
      <div className="aif-detail">
        <div className="aif-detail__main">
          <Answer question="What's wrong?" answer={report.whatsWrong} />
          <Answer question="What did they expect?" answer={report.expected} />
          <div className="aif-detail__answer">
            <p className="aif-detail__question">
              {report.kind === 'plateScan' ? 'What the scan found' : 'The suggested meal'}
            </p>
            <MealSummary meal={report.meal} />
          </div>
          <dl className="aif-detail__meta">
            <div className="aif-detail__meta-row">
              <dt>Tester</dt>
              <dd>
                {tester(report)}
                {report.username && report.name ? ` (${report.name})` : ''}
              </dd>
            </div>
            <div className="aif-detail__meta-row">
              <dt>Account id</dt>
              <dd className="aif-mono">{report.uid}</dd>
            </div>
            <div className="aif-detail__meta-row">
              <dt>{report.kind === 'plateScan' ? 'Scan id' : 'Suggestion'}</dt>
              <dd className="aif-mono">{report.refId ?? '—'}</dd>
            </div>
            <div className="aif-detail__meta-row">
              <dt>Submitted</dt>
              <dd>{formatAbsolute(report.createdAt)}</dd>
            </div>
          </dl>
        </div>
        {report.hasPhoto && <ReportPhoto id={report.id} />}
      </div>
    )}
  </li>
);

export const AiFeedbackPage: React.FC = () => {
  const [reports, setReports] = useState<AiFeedbackReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<KindFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReports(await aiFeedbackApi.getAll());
    } catch (e) {
      console.error('Failed to load AI feedback', e);
      setError("Couldn't load AI feedback. Check the admin key and API environment, then refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: reports.length, plateScan: 0, mealSuggestion: 0 };
    reports.forEach((r) => {
      if (r.kind in c) c[r.kind] += 1;
    });
    return c;
  }, [reports]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (kind !== 'all' && r.kind !== kind) return false;
      if (!q) return true;
      return [r.whatsWrong, r.expected, r.username, r.name, r.meal?.name, r.refId]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [reports, kind, search]);

  const hasFilter = kind !== 'all' || search.trim().length > 0;

  return (
    <div className="aif-page">
      <header className="aif-page__header">
        <div className="aif-page__title-row">
          <p className="aif-page__eyebrow">Operations</p>
          <h1 className="aif-page__title">AI feedback</h1>
        </div>
        <p className="aif-page__summary">
          Beta testers' reports from the app's "Something look off?" button on Plate Scan and
          suggested meals.
          <span aria-hidden> · </span>
          <strong>{counts.all}</strong> total
        </p>
      </header>

      <section className="aif-filters" aria-label="Filter AI feedback">
        <div className="aif-filters__chips" role="group" aria-label="Filter by feature">
          {KIND_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`aif-chip${kind === f.value ? ' aif-chip--active' : ''}`}
              onClick={() => setKind(f.value)}
              aria-pressed={kind === f.value}
            >
              <span>{f.label}</span>
              <span className="aif-chip__count">{counts[f.value]}</span>
            </button>
          ))}
        </div>
        <div className="aif-filters__right">
          <input
            className="aif-search"
            type="search"
            placeholder="Search notes, testers or meals"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search notes, testers or meals"
          />
          <button type="button" className="aif-refresh" onClick={() => void load()} disabled={loading}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </section>

      <section className="aif-list-wrap">
        {error ? (
          <div className="aif-empty aif-empty--error">{error}</div>
        ) : loading && reports.length === 0 ? (
          <div className="aif-empty">Loading AI feedback…</div>
        ) : visible.length === 0 ? (
          <div className="aif-empty">
            {reports.length === 0 ? (
              <>No reports yet. They show up here as soon as a tester sends one.</>
            ) : (
              <>
                <span>No reports match these filters.</span>
                {hasFilter && (
                  <button
                    type="button"
                    className="aif-empty__clear"
                    onClick={() => {
                      setKind('all');
                      setSearch('');
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <>
            <div className="aif-list-header" aria-hidden>
              <div className="aif-item__cell">Feature</div>
              <div className="aif-item__cell">What's wrong</div>
              <div className="aif-item__cell">Tester</div>
              <div className="aif-item__cell">Sent</div>
              <div className="aif-item__cell" />
            </div>
            <ul className="aif-list" role="list">
              {visible.map((r) => (
                <ReportItem
                  key={r.id}
                  report={r}
                  expanded={expandedId === r.id}
                  onToggle={() => setExpandedId((prev) => (prev === r.id ? null : r.id))}
                />
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
};
