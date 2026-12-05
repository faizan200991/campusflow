/**
 * Example Vercel serverless API route contract (Node runtime).
 *
 * Phase 01 ships only this health endpoint to prove the /api boundary works
 * and that Vercel rewrites do not intercept API paths. Real endpoints
 * (checkout, payment verification, ILMU proxy) arrive in later phases.
 */

export default function handler(_req: unknown, res: { status: (code: number) => { json: (body: unknown) => void } }) {
  res.status(200).json({
    ok: true,
    service: 'campusflow-api',
    phase: '01-foundation',
  })
}
