import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { compileAuthz } from "../../packages/hamur/src/build/authz.ts"
import type { ResolvedConfig } from "../../packages/hamur/src/config/types.ts"
import { defineEntities, setAuthz, type EntitiesDefinition } from "../../packages/hamur/src/server/authz/define.ts"
import { authzSet } from "../../packages/hamur/src/test/authorizer.ts"
import { POLICIES_DIR } from "../../packages/cms/src/build/admin.ts"
import { createFacts, type FactsOptions } from "../../packages/cms/src/server/facts.ts"

/**
 * Sets the policies the CMS ships as the build compiles them, beside `files`, the app's own `server/policies/`, with the facts of the
 * CMS tables and `app`, the app's own entities. `setAuthz(undefined)` takes them away.
 */
export async function useCmsPolicies(
  options: FactsOptions,
  files: Record<string, string> = {},
  app?: EntitiesDefinition,
): Promise<void> {
  const rootDir = await mkdtemp(join(tmpdir(), "cms-policies-"))
  try {
    for (const [name, text] of Object.entries(files)) await Bun.write(join(rootDir, "server/policies", name), text)
    if (app) {
      const sources = Object.keys(app.sources).map((type) => `${JSON.stringify(type)}: () => []`)
      const text = `export default defineEntities({ principal: () => null, sources: { ${sources.join(", ")} } })\n`
      await Bun.write(join(rootDir, "server/policies/entities.ts"), text)
    }
    const config = { rootDir, srcDir: join(rootDir, "app"), serverDir: join(rootDir, "server"), layers: [] }
    const state = (await compileAuthz(config as unknown as ResolvedConfig, [
      { dir: POLICIES_DIR, module: "@hamur/cms", lists: [{ action: "Cms::readDrafts", type: "Cms::Entry" }] },
    ]))!
    const set = await authzSet(state)
    const { principal, users, entries, media } = createFacts(options)
    setAuthz({
      engine: () => import("../../packages/hamur/src/server/authz/check.ts"),
      where: () => import("../../packages/hamur/src/server/authz/where.ts"),
      policies: async () => ({ default: set }),
      ...(app ? { entities: async () => ({ default: app }) } : {}),
      modules: {
        Cms: async () => ({
          default: defineEntities({
            principal,
            sources: { "Cms::User": users, "Cms::Entry": entries, "Cms::Media": media },
          }),
        }),
      },
    })
  } finally {
    await rm(rootDir, { recursive: true, force: true })
  }
}
