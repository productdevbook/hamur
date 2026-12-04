import { sha256 } from "../server/cache.ts"

/** The build id the payload carries (`buildId`) and the route manifest's path holds: from the client manifest the server bundle holds. */
export async function buildIdOf(manifest: unknown): Promise<string> {
  const { deploymentId: _, ...hashed } = manifest as Record<string, unknown>
  return (await sha256(JSON.stringify(hashed))).slice(0, 16)
}
