import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../../..')
const CONFIG = 'packages/ui-react/vitest.config.mts'

/**
 * `PRIMITIVE_COMPONENTS` of `packages/ui-react/vitest.config.mts` (BN-439): the components whose
 * upstream tests reach `react-next` through `src/<id>/index.ts`. The config is the one place the
 * set is written; the scripts read it from there.
 */
export function primitiveComponents(root = ROOT): Set<string> {
  const text = readFileSync(resolve(root, CONFIG), 'utf8')
  const list = /PRIMITIVE_COMPONENTS\s*=\s*new Set<string>\(\[([^\]]*)\]\)/.exec(text)
  if (!list)
    throw new Error(
      `hamur scripts: ${CONFIG} has no \`const PRIMITIVE_COMPONENTS = new Set<string>([...])\`, ` +
        `so the scripts cannot tell which components upstream tests reach through their public entry.`,
    )
  return new Set([...list[1].matchAll(/'([^']+)'/g)].map((match) => match[1]))
}

/** The public entry of a component in `react-next`, relative to the repository root. */
export const publicEntry = (id: string) => `packages/ui-react/src/${id}/index.ts`
