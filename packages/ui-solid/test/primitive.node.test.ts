import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SOURCE = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../src/internals/primitive.tsx'),
  'utf8',
)

describe('the Solid renderer source', () => {
  it('imports only core, dom, solid-js and @solidjs/web', () => {
    const specifiers = [...SOURCE.matchAll(/from '([^']+)'/g)].map((match) => match[1])
    expect(specifiers.length).toBeGreaterThan(0)
    for (const specifier of specifiers) {
      expect(specifier).toMatch(
        /^(solid-js|@solidjs\/web|@hamur\/ui-core|@hamur\/ui-(core|dom)\/primitive\/index|\.\/(props|keydownDeferral|release|useRegistered))$/,
      )
    }
  })

  it('holds no Proxy, no FinalizationRegistry and no tick signal', () => {
    expect(SOURCE).not.toMatch(/\bnew Proxy\b|\bFinalizationRegistry\b|\btick\b/i)
  })
})
