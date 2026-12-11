import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { BroadcastChannelTabs } from '../components/BroadcastChannelTabs';
import { broadcastApi, type PushAudience, type PushBroadcastResult } from '../api/broadcast';
import { API_ENVIRONMENT, SCHOOL } from '../config';
import './BroadcastPage.css';

// Must match the backend limits in uplate_backend/handlers/pushBroadcast.ts.
const MAX_TITLE = 100;
const MAX_BODY = 500;

const schoolName = SCHOOL.charAt(0).toUpperCase() + SCHOOL.slice(1);

export const PushBroadcastPage: React.FC = () => {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<PushAudience>('school');
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [result, setResult] = useState<PushBroadcastResult | null>(null);

  const isBeta = API_ENVIRONMENT === 'beta';
  const audienceLabel =
    audience === 'school' ? `every ${schoolName} user` : 'every UPlate user at every school';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);
    const next: { title?: string; body?: string } = {};
    if (!title.trim()) next.title = 'Title is required';
    if (!body.trim()) next.body = 'Message is required';
    setErrors(next);
    if (Object.keys(next).length === 0) setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    setConfirmOpen(false);
    setSending(true);
    setSendError(null);
    try {
      setResult(await broadcastApi.sendPush(title.trim(), body.trim(), audience));
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'The notification could not be sent. Try again.',
      );
    } finally {
      setSending(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setBody('');
    setAudience('school');
    setErrors({});
    setSendError(null);
    setResult(null);
  };

  if (result) {
    const count = `${result.sent} ${result.developersOnly ? 'developer account' : 'device'}${result.sent === 1 ? '' : 's'}`;
    return (
      <div className="broadcast">
        <div className="broadcast__result">
          <div className="broadcast__result-icon" aria-hidden="true">&#x2713;</div>
          <h1 className="broadcast__result-title">Notification sent</h1>
          <p className="broadcast__result-text">
            &ldquo;{title.trim()}&rdquo; went to {count}
            {result.developersOnly && ' (beta only pushes the developer allowlist)'}.
          </p>
          <div className="broadcast__result-actions">
            <Button variant="secondary" onClick={() => navigate('/')}>
              Back to dashboard
            </Button>
            <Button onClick={resetForm}>Send another</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="broadcast">
      <header className="broadcast__header">
        <BroadcastChannelTabs />
        <p className="broadcast__eyebrow">Broadcast</p>
        <h1 className="broadcast__title">Push notification</h1>
        <p className="broadcast__subtitle">
          Send a notification to the phones of users who have notifications turned on. Tapping it
          opens the app.
        </p>
      </header>

      <form className="broadcast__form" onSubmit={handleSubmit} noValidate>
        <div className="broadcast__modes" role="radiogroup" aria-label="Audience">
          <button
            type="button"
            role="radio"
            aria-checked={audience === 'school'}
            className={`broadcast__mode${audience === 'school' ? ' broadcast__mode--active' : ''}`}
            onClick={() => setAudience('school')}
            disabled={sending}
          >
            {schoolName} only
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={audience === 'all'}
            className={`broadcast__mode${audience === 'all' ? ' broadcast__mode--active' : ''}`}
            onClick={() => setAudience('all')}
            disabled={sending}
          >
            Every school
          </button>
        </div>

        <div className="broadcast__scope" role="note">
          <span className="broadcast__scope-icon" aria-hidden="true">&#x1F514;</span>
          <span className="broadcast__scope-text">
            <strong>Sends to {audienceLabel}.</strong>{' '}
            {isBeta
              ? 'You are on beta, so only accounts on the developer allowlist get it.'
              : 'You are on production: this reaches real students and cannot be undone.'}
          </span>
        </div>

        {sendError && (
          <div className="broadcast__alert" role="alert">
            <span className="broadcast__alert-icon" aria-hidden="true">!</span>
            <span>{sendError}</span>
          </div>
        )}

        <div className="form-field">
          <label className="form-field__label" htmlFor="push-title">
            Title
            <span className="form-field__required"> *</span>
          </label>
          <input
            id="push-title"
            className={`form-field__input${errors.title ? ' form-field__input--error' : ''}`}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New dining court hours"
            disabled={sending}
            maxLength={MAX_TITLE}
          />
          {errors.title ? (
            <div className="form-field__error">{errors.title}</div>
          ) : (
            <div className="broadcast__hint">
              {title.length}/{MAX_TITLE}. Keep it under about 40 characters so it isn&rsquo;t cut off.
            </div>
          )}
        </div>

        <div className="form-field">
          <label className="form-field__label" htmlFor="push-body">
            Message
            <span className="form-field__required"> *</span>
          </label>
          <textarea
            id="push-body"
            className={`form-field__input${errors.body ? ' form-field__input--error' : ''}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What should students know?"
            disabled={sending}
            maxLength={MAX_BODY}
            rows={4}
          />
          {errors.body ? (
            <div className="form-field__error">{errors.body}</div>
          ) : (
            <div className="broadcast__hint">
              {body.length}/{MAX_BODY}. Plain text; lock screens show about two lines.
            </div>
          )}
        </div>

        <div className="broadcast__actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/')}
            disabled={sending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Sending…' : 'Send notification'}
          </Button>
        </div>
      </form>

      <Modal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Send push notification?"
        onConfirm={handleConfirmSend}
        confirmText="Send"
        confirmVariant="danger"
        cancelText="Cancel"
      >
        <p>
          This pushes <strong>&ldquo;{title.trim()}&rdquo;</strong> to {audienceLabel} on{' '}
          <strong>{API_ENVIRONMENT}</strong>
          {isBeta && ' (developer allowlist only)'}. This can&rsquo;t be undone.
        </p>
      </Modal>
    </div>
  );
};
