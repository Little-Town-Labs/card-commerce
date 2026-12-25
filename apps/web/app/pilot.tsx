'use client';
import { useState } from 'react';
import { sourceSystems, pilotWindow, type PilotReport } from '@card/contracts';
import { Heading, Select, usePanel, useStore } from './ui';
import { Rollback } from './rollback';
import { Badge, DailyView } from './comparisons';
export function PilotView() {
  const { data } = useStore();
  const [tab, setTab] = useState('Daily comparison');
  const [day, setDay] = useState('');
  const { value: v, status } = usePanel<PilotReport>(
    '/pilot?locationId=' + data.locationId + (day ? '&day=' + day : ''),
  );
  return (
    <div className="stack">
      <Heading
        title="Pilot"
        description={
          'Parallel testing · ' +
          data.locations.find((r) => r.id === data.locationId)?.name +
          ' · ' +
          (v?.timezone ?? data.retailer.timezone)
        }
      />
      <div className="ccNotice">
        <b>Simulation only</b>
        <p>
          Keep Cart.com, Shopify and Lightspeed active together. These comparisons never switch systems.
        </p>
      </div>
      <div className="ccTabs" role="group" aria-label="Pilot tools">
        {['Daily comparison', '30-day review', 'Rollback'].map((name) => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      {status}
      {v && tab === 'Rollback' && <Rollback value={v} />}
      {!v && day && (
        <button className="button" onClick={() => setDay('')}>
          Return to yesterday
        </button>
      )}
      {v && tab === '30-day review' && (
        <Period
          value={v}
          select={(chosen) => {
            setDay(chosen);
            setTab('Daily comparison');
            window.scrollTo(0, 0);
          }}
        />
      )}
      {v && tab === 'Daily comparison' && (
        <>
          <div className="ccDay">
            <div className="grow">
              <h2>Local totals</h2>
              <p>Compare with fictional source records after the day has closed.</p>
            </div>
            <label>
              Business day
              <Select value={v.selected} onChange={(e) => setDay(e.target.value)}>
                {v.days.map((d) => (
                  <option key={d.day} value={d.day}>
                    {d.day}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <DailyView value={v} />
        </>
      )}
    </div>
  );
}

function Period({ value: v, select }: { value: PilotReport; select: (day: string) => void }) {
  return (
    <>
      <div className="card section">
        <div className="sectionBar">
          <h2>
            {v.matchedDays} of {pilotWindow} days matched
          </h2>
          <span className={'badge ' + (v.complete ? 'good' : 'warn')}>
            {v.complete ? 'Comparison complete' : 'Needs evidence'}
          </span>
        </div>
        <p>
          {v.days.at(-1)?.day} to {v.days[0]?.day} · {v.streak} consecutive through yesterday ·{' '}
          {v.windowOrders} orders
        </p>
        <progress
          className="ccProgress"
          aria-label="Matched days"
          value={v.matchedDays}
          max={pilotWindow}
        />
      </div>
      <section className="card section">
        <div className="sectionBar">
          <h2>Open checks</h2>
          <small>Owner decision required</small>
        </div>
        <ul className="ccChecksList">
          {v.blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </section>
      <section className="card section">
        <div className="sectionBar">
          <h2>Daily results</h2>
          <small>Choose a day to review the figures</small>
        </div>
        <div className="ccCalendar ccCalendarHead">
          <b>Day</b>
          {sourceSystems.map((s) => (
            <b key={s}>{s}</b>
          ))}
        </div>
        {v.days.map((d) => (
          <button key={d.day} className="ccCalendar" onClick={() => select(d.day)}>
            <b>{d.day}</b>
            {sourceSystems.map((source) => (
              <span key={source}>
                <small>{source}</small>
                <Badge state={d.states[source]} />
              </span>
            ))}
          </button>
        ))}
      </section>
    </>
  );
}
