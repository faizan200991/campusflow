/**
 * Example Vercel serverless API route contract (Node runtime).
 *
 * Phase 01 ships only this health endpoint to prove the /api boundary works
 * and that Vercel rewrites do not intercept API paths. Real endpoints
 * (checkout, payment verification, ILMU proxy) arrive in later phases.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'

export default async function handler(_req: VercelRequest, res: VercelResponse): Promise<void> {
  res.status(200).json({
    ok: true,
    service: 'campusflow-api',
    phase: '01-foundation',
    // Bump when the API changes; lets anyone verify which build is deployed
    // without dashboard access. Commit 7d8d3e4 = ESM fix.
    build: 'esm-7d8d3e4',
  })
}
