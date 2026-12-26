'use client';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useId,
  type ReactNode,
  type FormEvent,
} from 'react';
import { AlertCircle, Check, ChevronDown, LoaderCircle, X } from 'lucide-react';
import type { Workspace } from '@card/contracts';

export type Page =
  | 'Setup'
  | 'Pilot'
  | 'Imports'
  | 'Reports'
  | 'Valuation'
  | 'Marketplaces'
  | 'Pricing'
  | 'Inventory'
  | 'Bundles'
  | 'Stock history'
  | 'Register'
  | 'Orders'
  | 'Storefront'
  | 'Team'
  | 'Settings';
export type Mutation = {
  method?: 'PATCH' | 'POST';
  key?: string;
  message?: string;
  reset?: boolean;
  location?: string;
};
export type Store = {
  data: Workspace;
  page: Page;
  navigate: (p: Page) => void;
  modal: (content: ReactNode) => void;
  close: () => void;
  notify: (message: string) => void;
  refresh: (location?: string) => Promise<void>;
  mutate: <T = unknown>(path: string, body: unknown, options?: Mutation) => Promise<T>;
};
export const StoreContext = createContext<Store | null>(null);
export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw Error('Workspace unavailable');
  return value;
}
export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
    public verifiedSale = false,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  body?: unknown,
  options: Mutation = {},
  context?: Workspace,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    headers['x-card-action'] = '1';
    if (options.key) headers['Idempotency-Key'] = options.key;
  }
  if (context) headers['x-card-context'] = context.retailer.id + ':' + context.member.id;
  const res = await fetch('/api' + path, {
    method: body === undefined ? 'GET' : options.method || 'POST',
    cache: 'no-store',
    redirect: 'error',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const msg = await res.json().catch(() => ({}));
    throw new RequestError(
      res.status,
      msg?.message || 'Connection error. Please retry.',
      !!context && res.headers.get('x-sale-workspace') === headers['x-card-context'],
    );
  }
  return res.json();
}

export function Mark() {
  return (
    <span className="brand">
      <svg width="32" height="34" viewBox="0 0 34 36" aria-hidden>
        <g fill="currentColor">
          <rect x="2" y="7" width="20" height="26" rx="4" transform="rotate(-14 12 20)" opacity=".48" />
          <rect x="7" y="4" width="20" height="27" rx="4" transform="rotate(-2 17 18)" opacity=".8" />
          <rect
            x="12"
            y="3"
            width="20"
            height="27"
            rx="4"
            transform="rotate(12 22 17)"
            stroke="white"
            strokeWidth="1.5"
          />
        </g>
        <path
          d="M23 8c-.5 4.6.8 7.4 5 9-4.4 0-6.5 1.7-8 6 .4-4.2-1-7-5-9 4.4.1 6.6-1.8 8-6Z"
          fill="white"
        />
      </svg>
      <span>Card Commerce</span>
    </span>
  );
}

export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
export function Dialog({
  title,
  subtitle,
  children,
  wide = false,
  onDismiss,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  wide?: boolean;
  onDismiss?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    titleId = useId();
  const { close: closeWorkspace } = useStore();
  const close = onDismiss ?? closeWorkspace;
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const b = e.currentTarget.getBoundingClientRect();
          if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
            close();
        }
      }}
    >
      <header className="dialogTitle">
        <div>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button type="button" aria-label="Close" onClick={close} className="icon">
          <X />
        </button>
      </header>
      <div className="dialogBody">{children}</div>
    </dialog>
  );
}
export function Problem({ text }: { text: string }) {
  return text ? (
    <div className="problem" role="alert">
      <AlertCircle />
      {text}
    </div>
  ) : null;
}
export function Form({
  children,
  submit,
  label,
  variant,
  disabled,
  stay = false,
  cancel = 'Cancel',
}: {
  children?: ReactNode;
  submit: (data: FormData, key: string) => Promise<unknown>;
  label: string;
  variant?: string;
  disabled?: boolean;
  stay?: boolean;
  cancel?: string;
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    lock = useRef(false);
  const last = useRef<{ payload: string; key: string } | null>(null);
  const { close } = useStore();
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    const values = new FormData(e.currentTarget);
    const payload = JSON.stringify(Array.from(values));
    if (last.current?.payload !== payload) last.current = { payload, key: crypto.randomUUID() };
    lock.current = true;
    setPending(true);
    setError('');
    try {
      await submit(values, last.current.key);
      last.current = null;
      if (!stay) close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <form onSubmit={onSubmit}>
      <fieldset disabled={pending}>{children}</fieldset>
      <Problem text={error} />
      <footer className="formActions">
        {cancel && (
          <button type="button" className="button" disabled={pending} onClick={close}>
            {cancel}
          </button>
        )}
        <button
          type="submit"
          className={'button ' + (variant || 'primary')}
          disabled={disabled || pending}
        >
          {pending && <LoaderCircle className="spin" />}
          {label}
        </button>
      </footer>
    </form>
  );
}

export function Select({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="select">
      <select {...props}>{children}</select>
      <ChevronDown />
    </span>
  );
}
export const field = (form: FormData, key: string) => String(form.get(key) || '').trim();
export const usd = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export const count = (n: number) => n.toLocaleString('en-US');
export const initials = (s: string) =>
  s
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase();
export const date = (d: string, timezone: string) =>
  new Date(d).toLocaleString('en-US', {
    timeZone: timezone,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children}
    </div>
  );
}
export function Toast({ message }: { message: string }) {
  return message ? (
    <div role="status" className="toast">
      <Check />
      {message}
    </div>
  ) : null;
}

/** Refresh an authorized panel with the workspace. Ignore results after navigation. */
export function usePanel<T>(path: string | null) {
  const { data } = useStore();
  const [state, setState] = useState<{ path: string; value?: T; error?: string }>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    void request<T>(path, undefined, {}, data).then(
      (value) => {
        if (live) setState({ path, value });
      },
      (cause) => {
        if (live) setState({ path, error: cause.message });
      },
    );
    return () => {
      live = false;
    };
  }, [data, path, attempt]);
  const value = state?.path === path ? state?.value : undefined;
  const error = state?.path === path ? state?.error : undefined;
  const status =
    !path || value !== undefined ? null : error ? (
      <div className="actions">
        <Problem text={error} />
        <button className="button" onClick={() => retry(attempt + 1)}>
          Retry
        </button>
      </div>
    ) : (
      <p role="status">Loading…</p>
    );
  return { value, status };
}
export function optionalAmount(cents: number | null) {
  return cents == null ? '' : (cents / 100).toFixed(2);
}

export const counted = (value: number, label: string, plural = label + 's') =>
  count(value) + ' ' + (value === 1 ? label : plural);
