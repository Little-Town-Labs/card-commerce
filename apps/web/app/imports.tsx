'use client';
import { useState, type ReactNode } from 'react';
import { Download, FileInput } from 'lucide-react';
import {
  importLimit,
  importRows,
  sampleImport,
  type CommittedImport,
  type ReviewedImport,
  type ImportPreview,
  type Observation,
  type ProposedGroup,
} from '@card/contracts';
import { downloadJSON } from './download';
import { Heading, Form, Problem, Select, field, usd, counted, date, usePanel, useStore } from './ui';

type Stage = { rows: Observation[]; summary: ImportPreview };
function Input({ next, initial }: { next: (s: Stage) => void; initial: string }) {
  const { data, mutate } = useStore();
  const [raw, setRaw] = useState(initial),
    [fileError, setFileError] = useState(''),
    [loading, setLoading] = useState(false);
  async function read(file: File) {
    setRaw('');
    setFileError('');
    setLoading(true);
    try {
      if (file.size > importLimit) throw Error('Choose a file of at most 40 KiB.');
      setRaw(await file.text());
    } catch (e) {
      setFileError(e instanceof Error ? e.message : 'Could not read the file.');
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="card section">
      <div className="sectionBar">
        <h2>Opening inventory</h2>
        <button className="button" onClick={() => downloadJSON('sample-stock', sampleImport())}>
          <Download />
          Sample file
        </button>
      </div>
      <Form
        label="Preview import"
        cancel=""
        stay
        disabled={loading || !raw.trim()}
        submit={async () => {
          if (new TextEncoder().encode(raw).length > importLimit)
            throw Error('Reduce the sample to 40 KiB or less.');
          let value: unknown;
          try {
            value = JSON.parse(raw);
          } catch {
            throw Error('Choose a JSON array using the sample format.');
          }
          const parsed = importRows.safeParse(value);
          if (!parsed.success) {
            const problem = parsed.error.issues[0]!;
            const [index, key] = problem.path;
            throw Error(
              typeof index === 'number'
                ? 'Check row ' +
                    (index + 1) +
                    (key ? ' (' + String(key) + ')' : '') +
                    '. Only the sample fields are allowed.'
                : 'Use 1 to 96 rows from the sample format.',
            );
          }
          const rows = parsed.data;
          const summary = await mutate<ImportPreview>('/imports/preview', {
            locationId: data.locationId,
            rows,
          });
          next({ rows, summary });
        }}
      >
        <p>
          Use fictional rows in the sample JSON format. Leave out real vendor files, customer details and
          credentials. Preview checks up to 96 rows and 40 KiB without changing stock.
        </p>
        <label>
          Choose a sample file
          <input
            type="file"
            accept=".json,application/json"
            disabled={loading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void read(file);
            }}
          />
        </label>
        {fileError && <Problem text={fileError} />}
        <label>
          Inventory rows
          <textarea
            name="rows"
            className="ccJson"
            disabled={loading}
            rows={7}
            spellCheck={false}
            placeholder="Paste your fictional JSON array here"
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              setFileError('');
            }}
          />
        </label>
        <div className="actions">
          <button
            type="button"
            className="button"
            disabled={loading}
            onClick={() => {
              setFileError('');
              setRaw(JSON.stringify(sampleImport(), null, 2));
            }}
          >
            <FileInput />
            Use sample
          </button>
          <small>Three SKUs with one count to resolve</small>
        </div>
      </Form>
    </section>
  );
}
function Group({ group: g, children }: { group: ProposedGroup; children?: ReactNode }) {
  const item = g.rows[0]!;
  return (
    <section className="ccGroup">
      <div className="sectionBar">
        <div className="grow">
          <h3>
            {g.code} · {item.name}
          </h3>
          <small>
            {item.collection} · {item.variant} · {item.kind} · {item.productKey}
          </small>
        </div>
        <span className={'badge ' + (g.blockers.length ? 'bad' : g.issues.length ? 'warn' : 'good')}>
          {g.blockers.length ? 'Blocked' : g.issues.length ? 'Review' : 'Agrees'}
        </span>
      </div>
      {g.rows.map((r, i) => (
        <div key={i} className="ccSource">
          <span className="grow">
            <b>{r.source}</b>
            <small>
              {r.sourceId} · {r.barcode ?? 'No barcode'}
            </small>
            {g.blockers.length > 0 && (
              <small>
                {r.productKey} · {r.name} · {r.collection} · {r.variant} · {r.kind}
              </small>
            )}
          </span>
          <span>{counted(r.quantity, 'unit')}</span>
          <span>{usd(r.priceCents)}</span>
        </div>
      ))}
      {g.blockers.map((issue) => (
        <Problem key={issue} text={issue} />
      ))}
      {g.issues.length > 0 && <p className="ccHint">{g.issues.join(' · ')}</p>}
      {children}
    </section>
  );
}
function Preview({
  stage,
  previous,
  back,
  reviewed,
}: {
  stage: Stage;
  previous?: ReviewedImport;
  back: () => void;
  reviewed: (r: ReviewedImport) => void;
}) {
  const { data, mutate } = useStore();
  const { groups, blocked, preview } = stage.summary;
  const header = (
    <div className="sectionBar">
      <h2>
        {counted(groups.length, 'SKU')} from {counted(stage.rows.length, 'source row')}
      </h2>
      <button type="button" className="button" onClick={back}>
        Change file
      </button>
    </div>
  );
  return (
    <section className="card section">
      {blocked ? (
        <>
          {header}
          <Problem text="Correct the blocked rows and run a new preview. No items have been created." />
          {groups.map((g) => (
            <Group key={g.code} group={g} />
          ))}
        </>
      ) : (
        <Form
          label="Review opening stock"
          cancel=""
          stay
          submit={async (f, key) => {
            const choices = groups
              .filter((g) => g.issues.length)
              .map((g) => ({
                code: g.code,
                source: field(f, 'source-' + g.code),
                reason: String(f.get('reason-' + g.code) ?? ''),
              }));
            const plan = await mutate<ReviewedImport>(
              '/imports/review',
              { locationId: data.locationId, rows: stage.rows, preview, choices },
              { key },
            );
            reviewed(plan);
          }}
        >
          {header}
          <p>Each SKU uses one count and one unit price. Mirrored counts are never added together.</p>
          {groups.map((g) => (
            <Group key={g.code} group={g}>
              {g.issues.length > 0 && (
                <div className="grid2">
                  <label>
                    Use source for {g.code}
                    <Select
                      name={'source-' + g.code}
                      defaultValue={previous?.items.find((i) => i.code === g.code)?.source ?? ''}
                      required
                    >
                      <option value="" disabled>
                        Choose one
                      </option>
                      {g.rows.map((r) => (
                        <option key={r.source} value={r.source}>
                          {r.source} · {counted(r.quantity, 'unit')} · {usd(r.priceCents)}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <label>
                    Reason for {g.code}
                    <input
                      name={'reason-' + g.code}
                      defaultValue={previous?.items.find((i) => i.code === g.code)?.reason}
                      required
                      maxLength={90}
                      placeholder="How did you verify the count?"
                    />
                  </label>
                </div>
              )}
            </Group>
          ))}
        </Form>
      )}
    </section>
  );
}
function DecisionList({ plan }: { plan: ReviewedImport }) {
  return (
    <>
      {plan.items.map((x) => (
        <div key={x.code} className="ccGroup">
          <div className="sectionBar">
            <div className="grow">
              <h3>
                {x.code} · {x.name}
              </h3>
              <small>
                {x.variant} · {x.source} · {x.sourceId}
              </small>
            </div>
            <b>
              {counted(x.quantity, 'unit')} at {usd(x.priceCents)}
            </b>
          </div>
          <p>{x.reason}</p>
        </div>
      ))}
    </>
  );
}
function Review({
  plan,
  back,
  applied,
}: {
  plan: ReviewedImport;
  back: () => void;
  applied: () => void;
}) {
  const { data, mutate } = useStore();
  const units = plan.items.reduce((sum, x) => sum + x.quantity, 0);
  return (
    <section className="card section">
      <Form
        stay
        label="Apply opening stock"
        cancel=""
        submit={async (_, key) => {
          await mutate(
            '/imports/apply',
            { locationId: plan.locationId, reviewId: plan.reviewId },
            { key, message: 'Opening stock recorded' },
          );
          applied();
        }}
      >
        <div className="sectionBar">
          <h2>Opening stock review</h2>
          <button type="button" className="button" onClick={back}>
            Edit choices
          </button>
        </div>
        <p>
          {counted(units, 'unit')} across {counted(plan.items.length, 'SKU')} for{' '}
          {data.locations.find((l) => l.id === plan.locationId)?.name}. No stock has been added yet.
        </p>
        <DecisionList plan={plan} />
        <p>
          Applying creates new products and permanent stock history. If the reply is lost, check
          committed batches before retrying.
        </p>
        <label className="row">
          <input type="checkbox" required />I checked the location and counts
        </label>
      </Form>
    </section>
  );
}
function History() {
  const { data } = useStore();
  const { value, status } = usePanel<CommittedImport[]>('/imports?locationId=' + data.locationId);
  return (
    <section className="card section">
      <div className="sectionBar">
        <h2>Committed batches</h2>
        <small>This location</small>
      </div>
      {status}
      {value?.length === 0 && <p>No opening imports yet.</p>}
      {value?.map((plan) => (
        <details key={plan.id} className="ccEntry">
          <summary>
            <span className="grow">
              <b>
                {counted(plan.items.length, 'SKU')} · {date(plan.appliedAt, data.retailer.timezone)}
              </b>
              <small>
                {plan.actor} · {plan.id.slice(0, 8).toUpperCase()}
              </small>
            </span>
            <span>View decisions</span>
          </summary>
          <DecisionList plan={plan} />
          <h3>Original source records</h3>
          {plan.rows.map((r) => (
            <div key={r.source + r.sourceId} className="ccSource">
              <span className="grow">
                <b>
                  {r.code} · {r.source}
                </b>
                <small>{r.sourceId}</small>
              </span>
              <span>{counted(r.quantity, 'unit')}</span>
              <span>{usd(r.priceCents)}</span>
            </div>
          ))}
        </details>
      ))}
    </section>
  );
}
export function ImportsView() {
  const { data } = useStore();
  const [stage, setStage] = useState<Stage>();
  const [chosen, setChosen] = useState<ReviewedImport>();
  const [previous, setPrevious] = useState<ReviewedImport>();
  const [initial, restore] = useState('');
  const at = data.locations.find((l) => l.id === data.locationId)!;
  return (
    <div className="stack">
      <Heading
        title="Imports"
        description={'Cart.com, Shopify and Lightspeed · ' + at.name + ' · Synthetic data only'}
      />
      {chosen ? (
        <Review
          plan={chosen}
          back={() => {
            setPrevious(chosen);
            setChosen(undefined);
          }}
          applied={() => {
            setStage(undefined);
            setChosen(undefined);
            setPrevious(undefined);
            restore('');
          }}
        />
      ) : stage ? (
        <Preview
          stage={stage}
          reviewed={setChosen}
          previous={previous}
          back={() => {
            setPrevious(undefined);
            restore(JSON.stringify(stage.rows));
            setStage(undefined);
          }}
        />
      ) : (
        <>
          <Input next={setStage} initial={initial} />
          <History />
        </>
      )}
    </div>
  );
}
