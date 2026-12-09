/** Whether development-only checks run. Read at run time, so a test can switch the warnings off with `process.env.NODE_ENV`. */
export function isDevelopment(): boolean {
  const environment = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env
  return environment?.NODE_ENV !== 'production'
}
