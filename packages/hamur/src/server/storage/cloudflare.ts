/** `env` of `cloudflare:workers`, imported at first use through a specifier the bundler leaves alone; `driver` names the storage driver in the error. */
export async function workersEnv(driver: string): Promise<Record<string, unknown>> {
  const specifier = "cloudflare:workers"
  try {
    return ((await import(specifier)) as { env: Record<string, unknown> }).env
  } catch {
    throw new Error(
      `The ${driver} storage driver runs only on Cloudflare Workers (cloudflare:workers is not available)`,
    )
  }
}
