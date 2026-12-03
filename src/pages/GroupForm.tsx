import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  DEFAULT_GROUP_QUESTIONS,
  GROUP_TIMEZONE,
  MAX_GROUP_QUESTIONS,
  groupsApi,
  type GroupInput,
} from '../api/groups';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { formatLocalDay, todayLocalDay, validateGroupForm } from '../utils/groups';
import './SchoolwideCompetitions.css';
import './Groups.css';

const EMPTY: GroupInput = {
  name: '',
  description: '',
  enrollmentOpen: true,
  weeklyEnabled: true,
  emailEndDate: '',
  welcomeMessage: '',
  feedbackIntroduction: 'Thanks for testing UPlate! A few quick answers help us improve.',
  questions: DEFAULT_GROUP_QUESTIONS,
};

export function GroupForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const [values, setValues] = useState<GroupInput>(EMPTY);
  const [timezone, setTimezone] = useState(GROUP_TIMEZONE);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    groupsApi
      .get(id)
      .then((group) => {
        if (!active) return;
        if (group.state === 'archived') {
          navigate(`/groups/${id}`, { replace: true });
          return;
        }
        setTimezone(group.timezone);
        setValues({
          name: group.name,
          description: group.description,
          enrollmentOpen: group.enrollmentOpen,
          weeklyEnabled: group.weeklyEnabled,
          emailEndDate: group.emailEndDate,
          welcomeMessage: group.welcomeMessage,
          feedbackIntroduction: group.feedbackIntroduction,
          questions: group.questions.length ? group.questions : DEFAULT_GROUP_QUESTIONS,
        });
      })
      .catch((reason) => active && setError(reason instanceof Error ? reason.message : 'Could not load the group.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id, navigate]);

  const set = <K extends keyof GroupInput>(key: K, value: GroupInput[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const setQuestion = (index: number, value: string) =>
    set('questions', values.questions.map((q, i) => (i === index ? value : q)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validateGroupForm(values, todayLocalDay(timezone), isEditing);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    const input = { ...values, questions: values.questions.map((q) => q.trim()) };
    try {
      if (id) {
        // Enrollment and weekly state are changed from the group page's actions.
        const res = await groupsApi.update(id, {
          name: input.name,
          description: input.description,
          emailEndDate: input.emailEndDate,
          welcomeMessage: input.welcomeMessage,
          feedbackIntroduction: input.feedbackIntroduction,
          questions: input.questions,
        });
        navigate(`/groups/${id}`, { state: { resumeRequired: res.resumeRequired } });
      } else {
        const group = await groupsApi.create(input);
        navigate(`/groups/${group.id}`);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save the group.');
      setSaving(false);
    }
  }

  if (loading) return <div className="schoolwide-loading">Loading group…</div>;

  const endLabel = values.emailEndDate ? formatLocalDay(values.emailEndDate) : 'the end date';

  return (
    <div className="schoolwide-page schoolwide-page--form">
      <header className="schoolwide-header">
        <div>
          <p className="schoolwide-eyebrow">Test groups</p>
          <h1>{isEditing ? 'Edit group' : 'Create a group'}</h1>
          <p>
            Anyone with the link can join with Apple or Google. Joining records group membership only; it does not
            mean they installed or use the app.
          </p>
        </div>
      </header>
      <form className="schoolwide-form" onSubmit={submit} noValidate>
        <FormField label="Group name" type="text" value={values.name} onChange={(v) => set('name', String(v))} required />
        <FormField
          label="Brief description"
          type="textarea"
          value={values.description}
          onChange={(v) => set('description', String(v))}
          placeholder="Shown on the enrollment page"
        />

        <div className="schoolwide-date-grid">
          <FormField
            label="Last day for group emails"
            type="date"
            value={values.emailEndDate}
            onChange={(v) => set('emailEndDate', String(v))}
            required
          />
          <div className="form-field">
            <label className="form-field__label">Timezone</label>
            <p className="groups-fixed-value">{timezone}</p>
          </div>
        </div>
        <div className="schoolwide-note">
          The end date is inclusive. Enrollment closes and no welcome or weekly email starts after {endLabel} ends in
          campus time. Feedback links keep working for 14 days after that.
        </div>

        {!isEditing && (
          <div className="groups-toggles">
            <label>
              <input
                type="checkbox"
                checked={values.enrollmentOpen}
                onChange={(e) => set('enrollmentOpen', e.target.checked)}
              />{' '}
              Open enrollment now
            </label>
            <label>
              <input
                type="checkbox"
                checked={values.weeklyEnabled}
                onChange={(e) => set('weeklyEnabled', e.target.checked)}
              />{' '}
              Send weekly feedback emails
            </label>
          </div>
        )}

        <FormField
          label="Welcome message"
          type="textarea"
          value={values.welcomeMessage}
          onChange={(v) => set('welcomeMessage', String(v))}
          placeholder="Optional. Added to the welcome email in plain text."
        />
        <FormField
          label="Feedback form introduction"
          type="textarea"
          value={values.feedbackIntroduction}
          onChange={(v) => set('feedbackIntroduction', String(v))}
        />

        <fieldset className="groups-questions">
          <legend className="form-field__label">Feedback questions (short answer, up to {MAX_GROUP_QUESTIONS})</legend>
          {values.questions.map((question, index) => (
            <div className="groups-question-row" key={index}>
              <input
                className="form-field__input"
                aria-label={`Question ${index + 1}`}
                value={question}
                maxLength={300}
                onChange={(e) => setQuestion(index, e.target.value)}
              />
              <Button
                type="button"
                variant="secondary"
                disabled={values.questions.length <= 1}
                onClick={() => set('questions', values.questions.filter((_, i) => i !== index))}
              >
                Remove
              </Button>
            </div>
          ))}
          {values.questions.length < MAX_GROUP_QUESTIONS && (
            <Button type="button" variant="secondary" onClick={() => set('questions', [...values.questions, ''])}>
              Add question
            </Button>
          )}
          {isEditing && (
            <p className="groups-muted">
              Editing questions creates a new version. Emails already sent keep the questions they were sent with.
            </p>
          )}
        </fieldset>

        <section className="groups-preview" aria-label="Enrollment page preview">
          <h2>Enrollment page preview</h2>
          <p>
            <strong>{values.name || 'Group name'}</strong>
          </p>
          {values.description && <p>{values.description}</p>}
          <p>
            After you join, we’ll email a welcome message with a short feedback form.
            {values.weeklyEnabled
              ? ` You can also choose weekly feedback emails through ${endLabel}; unsubscribe anytime.`
              : ''}
          </p>
        </section>

        {error && <div className="schoolwide-alert" role="alert">{error}</div>}
        <div className="schoolwide-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(id ? `/groups/${id}` : '/groups')}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create group'}
          </Button>
        </div>
      </form>
    </div>
  );
}
