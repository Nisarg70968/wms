const app = require('./app');
const env = require('./config/env');

const server = app.listen(env.port, () => {
  console.log(`WMS API listening on http://localhost:${env.port} [${env.nodeEnv}]`);
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
  server.close(() => process.exit(1));
});
