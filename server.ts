import app, { IS_SERVERLESS, startServer } from './api/_app.js';

if (!IS_SERVERLESS) {
  startServer();
}

export default app;
