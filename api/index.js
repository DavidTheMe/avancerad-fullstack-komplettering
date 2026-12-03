const app = require('./app');

const port = process.env.PORT || 3000;
const HOST = '0.0.0.0';

const server = app.listen(port, HOST, () => {
  console.log(`[START] API lyssnar på ${HOST}:${port} (NODE_ENV=${process.env.NODE_ENV || 'development'})`);
});

process.on('unhandledRejection', (reason) => {
  console.error('[ERROR] Unhandled rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[FATAL] Uncaught exception:', err);
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('[STOP] SIGTERM mottagen, stänger servern...');
  server.close(() => process.exit(0));
});
