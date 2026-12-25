'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import { Mark, Problem, request } from './ui';

export function EmailLogin({ onLogin }: { onLogin: () => Promise<void> }) {
  const started = useRef(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const query = new URLSearchParams(window.location.search);
    const verifier = query.get('neon_auth_session_verifier');
    if (!verifier && !query.has('error')) return;
    window.history.replaceState(null, '', '/');
    const retry = 'This link could not be used. Request a new link and open it in this browser.';
    if (!verifier) {
      setProblem(retry);
      return;
    }
    setBusy(true);
    void request('/login/complete', { verifier })
      .then(onLogin)
      .catch(() => setProblem(retry))
      .finally(() => setBusy(false));
  }, [onLogin]);
  return (
    <main className="previewAccess">
      <section aria-labelledby="access-title">
        <Mark />
        <div className="accessForm">
          <div className="accessKind">
            <LockKeyhole size={15} />
            Private test store
          </div>
          <h1 id="access-title">{sent ? 'Check your email' : 'Sign in to Card Commerce'}</h1>
          {sent ? (
            <div role="status">
              <p>
                If your account has access, we’ll email you a sign-in link. Open it in this browser
                within 15 minutes.
              </p>
              <button className="button" onClick={() => setSent(false)}>
                Use a different email
              </button>
            </div>
          ) : (
            <>
              <p>Use the email address your store owner approved.</p>
              <form
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (busy) return;
                  const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
                  setBusy(true);
                  setProblem('');
                  try {
                    await request('/login/link', { email });
                    setSent(true);
                  } catch {
                    setProblem('We couldn’t send a link. Please try again in a few minutes.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label>
                  Email address
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    maxLength={254}
                    readOnly={busy}
                  />
                </label>
                <Problem text={problem} />
                <button className="button primary" disabled={busy}>
                  {busy ? 'Please wait…' : 'Email me a sign-in link'}
                  <ArrowRight />
                </button>
              </form>
            </>
          )}
        </div>
        <div className="accessNote">
          <Mail size={17} />
          <span>Invitation only. Test transactions only.</span>
        </div>
      </section>
    </main>
  );
}
