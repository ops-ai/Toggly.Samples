import { serve } from './dist/server/node.js';

const server = serve();
// Close the listener alongside the SDK client on graceful shutdown.
process.once('SIGTERM', () => server.close());
