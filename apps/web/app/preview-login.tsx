'use client';
import { useState } from 'react';
import { ArrowRight, LockKeyhole, FlaskConical } from 'lucide-react';
import { Mark, Problem, request, RequestError } from './ui';

export function PreviewLogin({ onLogin }: { onLogin: () => Promise<void> }) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');
  return (
    <main className="previewAccess">
      <section aria-labelledby="access-title">
        <Mark />
        <div className="accessForm">
          <div className="accessKind">
            <LockKeyhole size={15} />
            Private preview
          </div>
          <h1 id="access-title">Open your workspace</h1>
          <p>Enter the one-time code from your store owner or preview operator.</p>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (pending) return;
              const form = event.currentTarget;
              const code = String(new FormData(form).get('access') ?? '').trim();
              setPending(true);
              setProblem('');
              try {
                await request('/invitations/accept', { code });
                form.reset();
                await onLogin();
              } catch (error) {
                setProblem(
                  error instanceof RequestError && [400, 404].includes(error.status)
                    ? 'This code is invalid or expired. Ask for a new code for this preview.'
                    : 'Could not open the preview. Check your connection and try again.',
                );
              } finally {
                setPending(false);
              }
            }}
          >
            <label>
              Access code
              <input
                type="password"
                name="access"
                placeholder="Paste your code"
                required
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={150}
                readOnly={pending}
              />
            </label>
            <Problem text={problem} />
            <button className="button primary" disabled={pending}>
              {pending ? 'Opening workspace…' : 'Continue'} <ArrowRight />
            </button>
          </form>
        </div>
        <div className="accessNote">
          <FlaskConical size={17} />
          <span>Test transactions only. Use fictional details.</span>
        </div>
      </section>
    </main>
  );
}
