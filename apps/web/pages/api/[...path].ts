import type { NextApiRequest, NextApiResponse } from 'next';

// Body limits, JSON validation, session checks and streamed responses belong to Nest.
export const config = { api: { bodyParser: false, externalResolver: true, responseLimit: false } };
const { handlePreview } = require('@card/api') as {
  handlePreview(req: NextApiRequest, res: NextApiResponse): Promise<void>;
};
export default handlePreview;
