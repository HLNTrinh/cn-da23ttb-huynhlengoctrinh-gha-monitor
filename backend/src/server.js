import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/database.js';
import { syncAll } from './services/githubService.js';
import { initializeAdminAccount } from './services/adminAuthService.js';
import logger from './utils/logger.js';

const port = Number(process.env.PORT ?? 4000);
await connectDatabase();
const adminAccountState = await initializeAdminAccount();
if (adminAccountState === 'missing-config') {
  logger.warn('Admin login is not initialized. Set ADMIN_EMAIL and ADMIN_PASSWORD to enable the admin portal.');
}
const server = app.listen(port, () => logger.info(`API listening on port ${port}`));

if (process.env.SYNC_ON_START !== 'false') {
  let syncInProgress = false;
  const runSync = (errorMessage) => {
    if (syncInProgress) return;
    syncInProgress = true;
    syncAll()
      .catch((error) => logger.error(errorMessage, error))
      .finally(() => {
        syncInProgress = false;
      });
  };

  runSync('Initial GitHub sync failed');

  const intervalMinutes = Number(process.env.SYNC_INTERVAL_MINUTES ?? '0.1666667');
  if (Number.isFinite(intervalMinutes) && intervalMinutes > 0) {
    const syncTimer = setInterval(() => {
      runSync('Scheduled GitHub sync failed');
    }, intervalMinutes * 60 * 1000);
    syncTimer.unref();
  } else {
    logger.warn('SYNC_INTERVAL_MINUTES is invalid or disabled. Periodic GitHub sync will not run.');
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
