import { readMarketValue } from './market-value.js';
import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ownerExport } from './export.js';
import { reportInput } from '@card/contracts';
import type { Request } from 'express';
import { Db, fail } from './db.js';
import { cookie, location } from './session.js';
import { period, financialReport, valuation } from './report-data.js';

@Controller('reports')
export class Reporting {
  constructor(private readonly db: Db) {}
  @Post('export')
  download(@Req() req: Request, @Body() body: unknown) {
    // Only the App Router endpoint may serve a hosted export.
    if (this.db.preview) fail(404, 'Record not found.');
    return ownerExport(this.db, cookie(req), body);
  }
  @Get('valuation')
  marketValue(@Req() req: Request, @Query() query: unknown) {
    return this.db.asMember(cookie(req), 'reports', (ctx) => readMarketValue(ctx, query), false);
  }
  @Get()
  read(@Req() req: Request, @Query() query: unknown) {
    return this.db.asMember(
      cookie(req),
      'reports',
      async (ctx) => {
        const input = reportInput.parse(query),
          { locationId } = input;
        await location(ctx, locationId);
        const range = await period(ctx, input);
        const sales = await financialReport(ctx, locationId, range);
        return { ...sales, locationId, stock: await valuation(ctx, locationId) };
      },
      false,
    );
  }
}
