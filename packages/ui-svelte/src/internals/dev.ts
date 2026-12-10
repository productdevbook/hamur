import { DEV } from 'esm-env'

/**
 * Whether development-only checks run. `DEV` comes from the bundler's conditions and lets the
 * checks be removed from a production build. `NODE_ENV` is read when the check runs, as it is in
 * the other adapters, so a test can switch the warnings off with `process.env.NODE_ENV`.
 */
export function isDevelopment(): boolean {
  if (!DEV) {
    return false
  }
  const environment = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env
  return environment?.NODE_ENV !== 'production'
}
