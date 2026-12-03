import type { IncomingMessage, ServerResponse } from 'http';
import app from './_app.js';

export default function handler(req: IncomingMessage, res: ServerResponse): Promise<void> | void {
  try {
    const rawUrl = req.url || '/';

    if (rawUrl === '/api/index' || rawUrl.startsWith('/api/index?')) {
      try {
        const parsed = new URL(rawUrl, 'http://localhost');
        const vercelPath = parsed.searchParams.get('__vercel_path');
        const vercelHealth = parsed.searchParams.get('__vercel_health');

        if (vercelHealth === '1') {
          parsed.searchParams.delete('__vercel_health');
          const qs = parsed.searchParams.toString();
          req.url = `/health${qs ? `?${qs}` : ''}`;
        } else if (vercelPath !== null) {
          parsed.searchParams.delete('__vercel_path');
          const cleanSubPath = vercelPath.replace(/^\/+/, '');
          const qs = parsed.searchParams.toString();
          req.url = `/api/${cleanSubPath}${qs ? `?${qs}` : ''}`;
        } else {
          const origHeader =
            (req.headers['x-vercel-original-path'] as string | undefined) ||
            (req.headers['x-forwarded-uri'] as string | undefined);
          if (
            origHeader &&
            (origHeader.startsWith('/api/') || origHeader === '/health' || origHeader.startsWith('/health?'))
          ) {
            if (origHeader.includes('?')) {
              req.url = origHeader;
            } else {
              const qs = parsed.searchParams.toString();
              req.url = `${origHeader}${qs ? `?${qs}` : ''}`;
            }
          }
        }
      } catch {
        // keep rawUrl if URL parsing fails
      }
    }

    if (typeof res.once === 'function') {
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        res.once('finish', done);
        res.once('close', done);
        try {
          app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
        } catch (err) {
          console.error('[api/index] Express dispatch error:', err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                success: false,
                message: err instanceof Error ? err.message : 'Serverless handler error.',
              })
            );
          }
          resolve();
        }
      });
    }

    app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  } catch (err) {
    console.error('[api/index] Handler failure:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          success: false,
          message: err instanceof Error ? err.message : 'Serverless handler error.',
        })
      );
    }
  }
}
