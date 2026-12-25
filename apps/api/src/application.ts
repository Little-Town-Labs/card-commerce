import 'reflect-metadata';
import { syncRoute } from './live-catalog.js';
import { Module, HttpException, Catch, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { permits, type PreviewConfig } from './preview-config.js';
import express, { type Request, type Response, type NextFunction } from 'express';
import { ZodError } from 'zod';
import { Reporting } from './reporting.js';
import { Imports } from './imports.js';
import { Pilot } from './pilot.js';
import { Onboarding } from './onboarding.js';
import { Channels } from './channels.js';
import { Db } from './db.js';
import { Fulfillment } from './fulfillment.js';
import { Storefront } from './storefront.js';
import { Register } from './register.js';
import { Orders } from './orders.js';
import { Pricing } from './pricing.js';
import { Offers } from './offers.js';
import { Stock } from './stock.js';
import { Catalog } from './catalog.js';
import { cookie } from './session.js';
import { Foundation } from './foundation.js';

@Module({
  controllers: [
    Foundation,
    Catalog,
    Stock,
    Offers,
    Pricing,
    Orders,
    Register,
    Storefront,
    Fulfillment,
    Channels,
    Onboarding,
    Pilot,
    Imports,
    Reporting,
  ],
})
class ApiModule {}

@Catch()
class SafeErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const send = (status: number, message: string) => res.status(status).json({ message });
    if (error instanceof HttpException) {
      const status = error.getStatus();
      return send(status, status === 404 ? 'Record not found.' : error.message);
    }
    if (error instanceof ZodError) {
      const first = error.issues[0];
      return send(
        400,
        'Check ' + (first?.path.join(' ') || 'the submitted details') + ' and try again.',
      );
    }
    const cause = (error as { cause?: { code?: string } })?.cause;
    if (cause?.code === '23505') return send(409, 'That name, email or code is already in use.');
    if (cause?.code === '23503') return send(404, 'Related record not found.');
    if (cause?.code === '23514' || cause?.code === '22003')
      return send(400, 'This value is outside the allowed range.');
    if ((error as { type?: string })?.type === 'entity.too.large')
      return send(413, 'The sample is too large. Reduce its size and try again.');
    if ((error as { type?: string })?.type === 'entity.parse.failed') return send(400, 'Invalid JSON.');
    console.error('API error', cause?.code ?? 'INTERNAL');
    return send(500, 'Could not complete this request.');
  }
}

export async function createApi(config?: PreviewConfig) {
  const db = new Db(config);
  try {
    await db.check();
    const app = await NestFactory.create(
      { module: ApiModule, providers: [{ provide: Db, useValue: db }] },
      new ExpressAdapter(),
      {
        bodyParser: false,
        logger: false,
        abortOnError: false,
      },
    );
    const handler = app.getHttpAdapter().getInstance();
    handler.locals.preview = Boolean(config);
    handler.disable('x-powered-by');
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new SafeErrors());
    app.use(syncRoute(db, config));
    app.use((req: Request, res: Response, next: NextFunction) => {
      res.setHeader('Cache-Control', 'no-store');
      if (
        config
          ? !permits(config.host, req.method, (name) => req.header(name))
          : req.method !== 'GET' &&
            (req.headers['x-card-action'] !== '1' ||
              !req.is('application/json') ||
              (req.headers.origin !== undefined && req.headers.origin !== 'http://' + req.headers.host))
      ) {
        return res.status(403).json({ message: 'Use this app to submit changes.' });
      }
      next();
    });
    if (config?.login) {
      app.use(async (req: Request, res: Response, next: NextFunction) => {
        if (req.method === 'POST' && ['/api/login/link', '/api/login/complete'].includes(req.path))
          return next();
        try {
          await db.asMember(cookie(req), null, async () => undefined, false);
        } catch (error) {
          const status = error instanceof HttpException ? error.getStatus() : 503;
          return res
            .status(status)
            .json({ message: status === 401 ? 'Sign in to continue.' : 'Workspace unavailable.' });
        }
        next();
      });
    }
    const standard = express.json({ limit: '64kb' });
    const comparison = express.json({ limit: '1mb' });
    app.use((req: Request, res: Response, next: NextFunction) => {
      const parse =
        req.method === 'POST' && req.path === '/api/pilot/comparisons' ? comparison : standard;
      parse(req, res, next);
    });
    await app.init();
    return app;
  } catch (error) {
    await db.onModuleDestroy();
    throw error;
  }
}
