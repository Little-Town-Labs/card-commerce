'use client';
import { useState } from 'react';
import { ChevronRight, History, Send, AlertCircle } from 'lucide-react';
import {
  allowedActions,
  sampleFeed,
  channelLabel,
  openJob,
  type ChannelSummary,
  type Marketplace,
  type ChannelJob,
  type JobAction,
  type JobState,
} from '@card/contracts';
import { Dialog, Empty, Form, Select, date, useStore } from './ui';
import { Payload } from './channel-profiles';

const actionNames: Record<JobAction, string> = {
  submit: 'Simulate submission',
  outage: 'Simulate outage',
  reject: 'Simulate rejection',
  retry: 'Retry update',
  verify: 'Verify result',
  discard: 'Discard rejected update',
  retain: 'Confirm previous allocation',
};
const notes: Record<JobState, string> = {
  queued: 'Ready for submission',
  failed: 'Connection failed',
  submitted: 'Awaiting verification',
  blocked: 'Rejected',
  disputed: 'Disputed sale',
  confirmed: 'Verified',
  discarded: 'Discarded',
};
function Status({ job }: { job: ChannelJob }) {
  const mismatch = job.state === 'submitted' && job.observed !== null;
  const style =
    job.state === 'confirmed'
      ? 'good'
      : mismatch || ['failed', 'blocked', 'disputed'].includes(job.state)
        ? 'bad'
        : openJob(job)
          ? 'warn'
          : '';
  return <span className={'badge ' + style}>{mismatch ? 'Quantity mismatch' : notes[job.state]}</span>;
}
export function JobDialog({ job, value }: { job: ChannelJob; value: ChannelSummary }) {
  const { data, mutate } = useStore();
  const actions = allowedActions(job);
  const [action, choose] = useState(actions[0]);
  const listing = value.listings.find((l) => l.id === job.listingId);
  const reading = listing && (action === 'verify' || action === 'retain');
  const node = listing?.profile.shipNode;
  const subtitle =
    channelLabel[job.marketplace] + ' · ' + job.reference + ' · ' + job.kind + ' ' + job.revision;
  const snapshot = (
    <div className="stack">
      <div className="actions">
        <Status job={job} />
        {job.target !== null && <b>Requested quantity {job.target}</b>}
      </div>
      {job.batch && <small>Feed {job.batch}</small>}
      {job.history.at(-1)?.note && <p>{job.history.at(-1)?.note}</p>}
      <Payload message={job.message} />
      <details className="marketSample">
        <summary>History ({job.history.length})</summary>
        {job.history.map((change, index) => (
          <div className="row" key={index}>
            <History />
            <div>
              <b>{change.note}</b>
              <p>
                {change.actor} · {date(change.at, data.retailer.timezone)}
              </p>
              {change.batch && <small>Feed {change.batch}</small>}
            </div>
          </div>
        ))}
      </details>
    </div>
  );
  return (
    <Dialog title="Simulated update" subtitle={subtitle}>
      {action ? (
        <Form
          label={actionNames[action]}
          submit={(f, key) =>
            mutate(
              '/channels/decisions',
              {
                locationId: job.locationId,
                jobs: [{ id: job.id, version: job.version }],
                action,
                ...(reading
                  ? { observed: Number(f.get('observed')), node: f.get('node') ?? undefined }
                  : {}),
              },
              { key, message: 'Simulation updated' },
            )
          }
        >
          {snapshot}
          {actions.length > 1 && (
            <label>
              Test outcome
              <Select name="action" value={action} onChange={(e) => choose(e.target.value as JobAction)}>
                {actions.map((a) => (
                  <option key={a} value={a}>
                    {actionNames[a]}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {action === 'retain' && (
            <div className="marketNote">
              <AlertCircle />
              <p>
                Confirm the intervening update was rejected and the original offer is still active. Retry
                the waiting purchase next.
              </p>
            </div>
          )}
          {reading && (
            <div className="grid2">
              <label>
                Observed quantity
                <input name="observed" type="number" required min={0} max={9999} />
                <small>Previous quantity {listing.confirmed}</small>
              </label>
              {node && (
                <label>
                  Observed node
                  <input name="node" required maxLength={70} />
                  <small>Expected {node}</small>
                </label>
              )}
            </div>
          )}
        </Form>
      ) : (
        snapshot
      )}
    </Dialog>
  );
}

function Feed({ jobs }: { jobs: ChannelJob[] }) {
  const { mutate, data } = useStore();
  const [selected, select] = useState(jobs.slice(0, 50).map((j) => j.id));
  return (
    <Dialog
      title="Submit sample feed"
      subtitle="Select up to 50 queued Walmart listings. Verify each item separately."
    >
      <Form
        label="Submit sample feed"
        submit={(f, key) => {
          const ids = new Set(f.getAll('jobs'));
          if (!ids.size || ids.size > 50) throw Error('Select 1–50 queued updates.');
          const items = jobs.filter((j) => ids.has(j.id)).map(({ id, version }) => ({ id, version }));
          return mutate(
            '/channels/decisions',
            { locationId: data.locationId, jobs: items, action: 'submit' },
            { key, message: 'Sample feed submitted locally' },
          );
        }}
      >
        <div className="list">
          {jobs.map((job) => (
            <label key={job.id} className="row">
              <input
                type="checkbox"
                name="jobs"
                checked={selected.includes(job.id)}
                value={job.id}
                onChange={(e) =>
                  select(
                    e.target.checked ? [...selected, job.id] : selected.filter((id) => id !== job.id),
                  )
                }
              />
              {job.reference} · {job.target} units
            </label>
          ))}
        </div>
        {!!selected.length && selected.length <= 50 && (
          <Payload
            message={sampleFeed(jobs.filter((j) => selected.includes(j.id)).map((j) => j.message))}
          />
        )}
      </Form>
    </Dialog>
  );
}

export function Outbox({ value, market }: { value: ChannelSummary; market: Marketplace }) {
  const { data, modal } = useStore();
  const [view, set] = useState('all');
  const all = value.jobs.filter((j) => j.marketplace === market);
  const jobs = all.filter((j) => view === 'all' || (view === 'open' ? openJob(j) : !openJob(j)));
  const ready = all.filter(
    (j) => j.marketplace === 'walmart' && j.kind === 'listing' && j.state === 'queued',
  );
  return (
    <section className="card section">
      <div className="sectionBar">
        <h2>{channelLabel[market]} updates</h2>
        <div className="actions">
          {ready.length > 0 && (
            <button className="button" onClick={() => modal(<Feed jobs={ready} />)}>
              <Send />
              Create feed
            </button>
          )}
          <Select aria-label="Show updates" value={view} onChange={(e) => set(e.target.value)}>
            <option value="all">All updates</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </Select>
        </div>
      </div>
      {!jobs.length && (
        <Empty title="No matching updates">
          <p>Queue a listing or import a sample order.</p>
        </Empty>
      )}
      {jobs.map((job) => (
        <button
          className="row marketRow"
          key={job.id}
          aria-label={'Review ' + job.kind + ' ' + job.reference + ' revision ' + job.revision}
          onClick={() => modal(<JobDialog job={job} value={value} />)}
        >
          <span className="labelPair">
            <b>{job.reference}</b>
            <small className="capitalize">
              {job.kind} · Revision {job.revision}
            </small>
          </span>
          <span className="labelPair">
            <b>{job.target !== null ? job.target + ' units' : job.history.length + ' steps'}</b>
            <small>
              {date(job.createdAt, data.retailer.timezone)}
              {job.batch && ' · Feed ' + job.batch.slice(0, 8)}
            </small>
          </span>
          <Status job={job} />
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}
