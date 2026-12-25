// Preloaded ONLY by the local rehearsal. Keep the driver, SNI and certificate
// checks in the actual build. Map just the fictional endpoint onto a private
// Unix socket before DNS. Never open a connection to a database over TCP.
import { Socket } from 'node:net';

const connect = Socket.prototype.connect;
const file = process.env.TEST_PREVIEW_SOCKET;
if (!/^\/tmp\/cc-preview-[A-Za-z0-9]{6}\/relay$/.test(file ?? '')) throw Error('Missing isolated relay');
Socket.prototype.connect = function (...args) {
  const [port, host] = args;
  if (Number(port) === 5432) {
    if (host !== 'ep-fictional-000000-pooler.us-east-2.aws.neon.tech')
      throw Error('Unexpected database endpoint.');
    return connect.call(this, file);
  }
  return Reflect.apply(connect, this, args);
};
