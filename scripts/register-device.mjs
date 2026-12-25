import { DatabaseSync } from 'node:sqlite';
import { appendTicket, sealShift, startDevice } from '@card/contracts';

// Local SQLite adapter for restart and multi-window register qualification.
// A device owns a single shift per file. A second initialization must fail.
export function openDevice(file) {
  const db = new DatabaseSync(file);
  db.exec(
    'PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS device(id INTEGER PRIMARY KEY CHECK(id=1), state TEXT NOT NULL CHECK(json_valid(state)))',
  );
  const read = () => JSON.parse(db.prepare('SELECT state FROM device WHERE id=1').get().state);
  const change = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const after = fn(read());
      db.prepare('UPDATE device SET state=? WHERE id=1').run(JSON.stringify(after));
      db.exec('COMMIT');
      return after;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };
  return {
    read,
    initialize(shift) {
      db.prepare('INSERT INTO device VALUES(1,?)').run(JSON.stringify(startDevice(shift)));
    },
    sell(ticket) {
      return change((d) => appendTicket(d, ticket));
    },
    acknowledge(operationId) {
      return change((d) => {
        if (d.tickets[d.ack]?.operationId !== operationId)
          throw Error('Unexpected receipt acknowledgment.');
        return { ...d, ack: d.ack + 1 };
      });
    },
    seal(operationId, countedCents) {
      return change((d) => sealShift(d, operationId, countedCents));
    },
    close() {
      db.close();
    },
  };
}
