'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChartNoAxesCombined,
  ChartPie,
  FileInput,
  ClipboardCheck,
  ListChecks,
  Globe2,
  Layers3,
  Tags,
  ReceiptText,
  History,
  ScanLine,
  Boxes,
  ChevronRight,
  ChevronsUpDown,
  MapPin,
  Menu,
  PanelLeft,
  Settings2,
  Users,
  Store as Shop,
  X,
  HelpCircle,
  LoaderCircle,
  FlaskConical,
} from 'lucide-react';
import { can, type Workspace } from '@card/contracts';
import { Reports } from './reporting';
import { MarketValuation } from './market-valuation';
import { ImportsView } from './imports';
import { PilotView } from './pilot';
import { SetupView } from './onboarding';
import { Markets } from './channels';
import { StorefrontView } from './storefront';
import { PricingView } from './pricing';
import { StockHistory } from './stock';
import { OrderView } from './orders';
import { Register } from './register';
import { CatalogView } from './catalog';
import { Login, ProfilePicker, RetailerPicker, Settings, Team } from './administration';
import {
  Dialog,
  initials,
  Mark,
  Problem,
  request,
  RequestError,
  StoreContext,
  Toast,
  type Page,
  type Mutation,
} from './ui';

import { privatePreview } from './mode';

function Help() {
  return (
    <Dialog
      title={privatePreview ? 'Private preview' : 'Local demo'}
      subtitle="This workspace uses synthetic data."
    >
      <div className="stack">
        <p>
          Use the retailer name to create a separate store or switch between your stores. The location
          selector changes whose stock you see.
        </p>
        <p>
          {!privatePreview && 'Choose your profile to try another role. '}Use fictional data only. No
          invitations, payments or marketplace updates leave the app.
        </p>
        <p>
          Open a sealed box or case from its product details. In Bundles, combine multiple physical items
          into an offer. Its availability follows the scarcest component.
        </p>
        <p>
          In Register, scan or select products. Hold the basket for 15 minutes or complete a test sale.
          Reconcile the ledger in Stock history.
        </p>
      </div>
    </Dialog>
  );
}
const pages = [
  { name: 'Inventory', icon: Boxes, group: 'Workspace' },
  { name: 'Bundles', icon: Layers3, group: 'Workspace' },
  { name: 'Pricing', icon: Tags, group: 'Workspace' },
  { name: 'Stock history', icon: History, group: 'Workspace' },
  { name: 'Register', icon: ScanLine, group: 'Sales' },
  { name: 'Orders', icon: ReceiptText, group: 'Sales' },
  { name: 'Marketplaces', icon: Globe2, group: 'Sales' },
  { name: 'Storefront', icon: Shop, group: 'Sales' },
  { name: 'Valuation', icon: ChartPie, group: 'Insights' },
  { name: 'Reports', icon: ChartNoAxesCombined, group: 'Insights' },
  { name: 'Pilot', icon: ClipboardCheck, group: 'Insights' },
  { name: 'Setup', icon: ListChecks, group: 'Administration' },
  { name: 'Imports', icon: FileInput, group: 'Administration' },
  { name: 'Team', icon: Users, group: 'Administration' },
  { name: 'Settings', icon: Settings2, group: 'Administration' },
] as const;
const first: Page = 'Inventory';
export default function PageView() {
  const [data, setData] = useState<Workspace | null>(null),
    current = useRef<Workspace | null>(null);
  const [page, setPage] = useState<Page>(first);
  const [mobile, setMobile] = useState(false),
    [compact, setCompact] = useState(false);
  const [modalState, setModal] = useState<{ content: ReactNode; id: number } | null>(null);
  const [toast, setToast] = useState(''),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true);
  const counter = useRef(0),
    generation = useRef(0),
    started = useRef(false);
  const announce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function notify(message: string) {
    clearTimeout(announce.current);
    setToast(message);
    announce.current = setTimeout(() => setToast(''), 3100);
  }
  function modal(content: ReactNode) {
    setMobile(false);
    setModal({ content, id: ++counter.current });
  }
  function close() {
    setModal(null);
  }
  function navigate(next: Page) {
    setPage(next);
    setMobile(false);
    close();
    window.scrollTo(0, 0);
  }
  const workspaceVersion = useRef(0);
  const loadWorkspace = useCallback(async (location?: string): Promise<boolean> => {
    const selected = location ?? current.current?.locationId;
    const seq = ++generation.current;
    try {
      const next = await request<Workspace>('/workspace' + (selected ? '?locationId=' + selected : ''));
      if (seq !== generation.current) return false;
      if (
        current.current?.member.id !== next.member.id ||
        current.current?.member.role !== next.member.role ||
        current.current?.retailer.id !== next.retailer.id
      ) {
        workspaceVersion.current++;
        setModal(null);
        setPage(first);
        setMobile(false);
        setToast('');
      }
      if (current.current?.locationId !== next.locationId) workspaceVersion.current++;
      current.current = next;
      setData(next);
      setError('');
      localStorage.setItem('cc.entered', '1');
      if (can(next.member.role, 'sell')) {
        const scope = next.retailer.id + ':' + next.member.id;
        if (localStorage.getItem('cc.deviceScope') !== scope)
          localStorage.setItem('cc.deviceScope', scope);
      } else localStorage.removeItem('cc.deviceScope');
      return true;
    } catch (e) {
      if (seq !== generation.current) return false;
      if (e instanceof RequestError && e.status === 401) {
        workspaceVersion.current++;
        localStorage.removeItem('cc.deviceScope');
        current.current = null;
        setData(null);
        setModal(null);
        setError('');
        return false;
      }
      if (e instanceof RequestError && e.status === 404 && selected) return loadWorkspace('');
      setError('Could not refresh this workspace. Check your connection and retry.');
      return false;
    } finally {
      if (seq === generation.current) setLoading(false);
    }
  }, []);
  const refresh = useCallback(
    async (location?: string) => {
      await loadWorkspace(location);
    },
    [loadWorkspace],
  );
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function start() {
      try {
        if (
          !privatePreview &&
          !localStorage.getItem('cc.entered') &&
          !localStorage.getItem('cc.signout')
        ) {
          const active = await request<Workspace>('/workspace').catch((e) => {
            if (e instanceof RequestError && e.status === 401) return null;
            throw e;
          });
          if (!active) await request('/demo/session', { profile: 'owner' });
        }
        await refresh('');
      } catch {
        setError(
          privatePreview
            ? 'The private preview could not be opened.'
            : 'The local demo could not be opened.',
        );
        setLoading(false);
      }
    }
    void start();
  }, [refresh]);
  useEffect(() => {
    if (!data) return;
    const update = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const interval = setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', update);
    };
  }, [data, refresh]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobile(false);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);
  async function mutate<T>(path: string, body: unknown, options: Mutation = {}): Promise<T> {
    try {
      const version = workspaceVersion.current;
      if (
        !data ||
        data.member.id !== current.current?.member.id ||
        data.retailer.id !== current.current.retailer.id ||
        data.member.role !== current.current.member.role ||
        data.locationId !== current.current.locationId
      )
        throw new RequestError(409, 'The active workspace changed. Please refresh.');
      const result = await request<T>(path, body, options, data);
      // Never expose a delayed receipt or invite after another tab changes session.
      const verified = await loadWorkspace(options.reset ? '' : options.location);
      if (!verified || (!options.reset && workspaceVersion.current !== version))
        throw new Error('Action saved. Refresh this workspace to confirm the result before retrying.');
      if (options.message) notify(options.message);
      return result;
    } catch (e) {
      if (e instanceof RequestError && (e.status === 401 || e.status === 409)) await refresh();
      throw e;
    }
  }
  if (loading)
    return (
      <main className="loading">
        <Mark />
        <LoaderCircle className="spin" />
      </main>
    );
  if (!data)
    return error ? (
      <main className="loading">
        <Problem text={error} />
        <button className="button" onClick={() => window.location.reload()}>
          Retry
        </button>
      </main>
    ) : (
      <Login onLogin={() => refresh('')} />
    );
  const { retailer, member, locations, locationId } = data;
  const nav = pages.filter(
    (p) =>
      (p.name !== 'Storefront' || can(member.role, 'settings')) &&
      (p.name !== 'Marketplaces' || can(member.role, 'channels')) &&
      (p.name !== 'Valuation' || can(member.role, 'reports')) &&
      (p.name !== 'Reports' || can(member.role, 'reports')) &&
      (p.name !== 'Imports' || can(member.role, 'settings')) &&
      (p.name !== 'Pilot' || can(member.role, 'settings')) &&
      (p.name !== 'Setup' || can(member.role, 'settings')) &&
      (p.name !== 'Pricing' || can(member.role, 'pricing')) &&
      (p.name !== 'Team' || can(member.role, 'team')) &&
      (p.name !== 'Register' || can(member.role, 'sell')) &&
      (p.name !== 'Orders' || can(member.role, 'orders')),
  );
  const group = nav.find((p) => p.name === page)?.group;
  return (
    <StoreContext.Provider value={{ data, page, navigate, modal, close, refresh, mutate, notify }}>
      <div className={'shell' + (compact ? ' collapsed' : '') + (mobile ? ' menuOpen' : '')}>
        {mobile && (
          <button className="scrim" aria-label="Close navigation" onClick={() => setMobile(false)} />
        )}
        <aside className="sidebar">
          <div className="logoRow">
            <button onClick={() => navigate(first)} aria-label="Card Commerce home">
              <Mark />
            </button>
            <button aria-label="Close menu" className="icon mobile" onClick={() => setMobile(false)}>
              <X />
            </button>
          </div>
          <button
            className="storeSelect"
            onClick={() => modal(<RetailerPicker />)}
            title="Switch retailer"
          >
            <span className="shopIcon">
              <Shop />
            </span>
            <b>{retailer.name}</b>
            <ChevronsUpDown />
          </button>
          <nav aria-label="Workspace">
            {nav.map(({ name, icon: Icon, group: g }, idx) => (
              <div key={name}>
                {nav[idx - 1]?.group !== g && <h3>{g}</h3>}
                <button
                  onClick={() => navigate(name)}
                  className="nav"
                  title={name}
                  aria-current={name === page ? 'page' : undefined}
                >
                  <Icon />
                  <span>{name}</span>
                </button>
              </div>
            ))}
          </nav>
          <div className="sideFooter">
            <button className="nav" onClick={() => modal(<Help />)} title="Quick guide">
              <HelpCircle />
              <span>Quick guide</span>
            </button>
            <button
              className="profile"
              onClick={() => modal(<ProfilePicker />)}
              title={privatePreview ? 'Account' : 'Demo profiles'}
            >
              <span className="avatar">{initials(member.name)}</span>
              <span className="grow">
                <b>{member.name}</b>
                <small className="capitalize">{member.role}</small>
              </span>
              <ChevronsUpDown />
            </button>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <button aria-label="Open menu" className="icon mobile" onClick={() => setMobile(true)}>
              <Menu />
            </button>
            <button
              className="icon desktop"
              aria-label="Toggle sidebar"
              onClick={() => setCompact(!compact)}
            >
              <PanelLeft />
            </button>
            <div className="crumb">
              <span>{group}</span>
              <ChevronRight />
              <b>{page}</b>
            </div>
            <div className="mobile mobileLogo">
              <Mark />
              <span className="mobileDemo">{privatePreview ? 'Preview' : 'Demo'}</span>
            </div>
            <div className="topEnd">
              <button className="demo" onClick={() => modal(<Help />)}>
                <FlaskConical />
                {privatePreview ? 'Private preview' : 'Local demo'}
              </button>
              <label className="locSelect">
                <MapPin />
                <select
                  aria-label="Active location"
                  value={locationId}
                  onChange={(e) => {
                    close();
                    void refresh(e.target.value);
                  }}
                >
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
                <ChevronsUpDown />
              </label>
            </div>
          </header>
          <main className="content" key={retailer.id + member.id + member.role + locationId + page}>
            {error && (
              <div className="actions">
                <Problem text={error} />
                <button onClick={() => refresh()} className="button">
                  Retry
                </button>
              </div>
            )}
            {page === 'Marketplaces' && can(member.role, 'channels') && (
              <Markets key={data.locationId} />
            )}
            {page === 'Valuation' && can(member.role, 'reports') && <MarketValuation />}
            {page === 'Reports' && can(member.role, 'reports') && <Reports key={data.locationId} />}
            {page === 'Imports' && can(member.role, 'settings') && <ImportsView key={data.locationId} />}
            {page === 'Pilot' && can(member.role, 'settings') && <PilotView key={data.locationId} />}
            {page === 'Setup' && can(member.role, 'settings') && <SetupView key={data.locationId} />}
            {page === 'Pricing' && can(member.role, 'pricing') && <PricingView />}
            {page === 'Storefront' && can(member.role, 'settings') && <StorefrontView />}
            {page === 'Inventory' && <CatalogView />}
            {page === 'Bundles' && <CatalogView bundles />}
            {page === 'Orders' && can(member.role, 'orders') && <OrderView />}
            {page === 'Stock history' && <StockHistory />}
            {page === 'Register' && can(member.role, 'sell') && <Register />}
            {page === 'Team' && can(member.role, 'team') && <Team />}
            {page === 'Settings' && <Settings />}
          </main>
        </div>
      </div>
      {modalState && <div key={modalState.id}>{modalState.content}</div>}
      <Toast message={toast} />
    </StoreContext.Provider>
  );
}
