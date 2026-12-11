import { HttpError, sha256, type Env } from './http.ts'

/** Writes allowed per IP hash per minute. */
const LIMITS = { application: 5, name: 5, voter: 5, vote: 30 } as const

export const ipHash = (request: Request, env: Env): Promise<string> =>
  sha256(`${env.IP_SALT ?? 'component-showcase'}:${request.headers.get('cf-connecting-ip') ?? 'local'}`)

/** Counts a write for this IP hash in the current minute and refuses it past the limit. */
export async function rateLimit(env: Env, ip: string, bucket: keyof typeof LIMITS): Promise<void> {
  const window = Math.floor(Date.now() / 60000)
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (bucket, ip_hash, window_start, count) VALUES (?, ?, ?, 1)
     ON CONFLICT (bucket, ip_hash, window_start) DO UPDATE SET count = count + 1
     RETURNING count`,
  )
    .bind(bucket, ip, window)
    .first<{ count: number }>()
  if (Math.random() < 0.02) {
    await env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?')
      .bind(window - 60)
      .run()
  }
  if ((row?.count ?? 0) > LIMITS[bucket])
    throw new HttpError(429, 'Too many requests from your network. Wait a minute and try again.')
}
