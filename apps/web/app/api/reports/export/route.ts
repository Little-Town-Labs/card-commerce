// The App Router produces a streaming Node function for large snapshots.
export const runtime = 'nodejs';
const { handleExport } = require('@card/api') as { handleExport(request: Request): Promise<Response> };
export async function POST(request: Request) {
  return handleExport(request);
}
