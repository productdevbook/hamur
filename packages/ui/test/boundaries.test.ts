import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// docs/design/10-ui.md, Package: nothing in core, dom, the mirror or the adapters depends on the
// styled layer.
const PACKAGES = join(dirname(fileURLToPath(import.meta.url)), '../..')
const NAME = /@hamur\/ui(?![\w-])/

function* sources(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      yield* sources(path)
    } else {
      yield path
    }
  }
}

function mentions(folder: string) {
  const root = join(PACKAGES, folder)
  const found: string[] = []
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  for (const field of [
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'optionalDependencies',
  ]) {
    for (const name of Object.keys(manifest[field] ?? {})) {
      if (NAME.test(name)) {
        found.push(`package.json ${field}: ${name}`)
      }
    }
  }
  for (const file of sources(join(root, 'src'))) {
    if (NAME.test(readFileSync(file, 'utf8'))) {
      found.push(relative(root, file))
    }
  }
  return found
}

describe('boundaries', () => {
  it.each(
    ['ui-core', 'ui-dom', 'ui-react', 'ui-vue', 'ui-svelte', 'ui-angular', 'ui-solid'].map((folder) => ({
      folder,
    })),
  )('packages/$folder does not name @hamur/ui', ({ folder }) => {
    expect(mentions(folder)).toEqual([])
  })
})
