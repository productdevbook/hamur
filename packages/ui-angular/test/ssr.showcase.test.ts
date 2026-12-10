/**
 * Every Angular example of the showcase (`apps/ui-showcase/src/examples/angular` and
 * `apps/ui-examples/app/islands/angular`) renders on
 * the server and hydrates without an error, and the render that hydrates leaves the server's
 * markup byte for byte. Two things aside: Angular's hydration markers, and how each DOM
 * serializes a `style` the client writes again (`normalizeStyles`).
 */
import { Component, reflectComponentType } from '@angular/core'
import type { Type } from '@angular/core'
import { describe, expect, it } from 'vitest'
import {
  appMarkup,
  hydrate,
  normalizeStyles,
  serverRender,
  stripHydrationMarkers,
} from './ssr/harness'

declare global {
  // Vite's, which this package's types do not include.
  interface ImportMeta {
    glob<T>(pattern: string | string[], options: { eager: true }): Record<string, T>
  }
}

const modules = import.meta.glob<{ Example?: Type<unknown>; default?: Type<unknown> }>(
  [
    '../../../apps/ui-showcase/src/examples/angular/*.ts',
    '../../../apps/ui-examples/app/islands/angular/*.ts',
    '!../../../apps/ui-examples/app/islands/angular/_*.ts',
  ],
  { eager: true },
)

/** Not an example: the showcase's compare page opens it with its required `open` and `container`. */
const NOT_EXAMPLES = new Set(['CompareDialog'])

function asRoot(example: Type<unknown>): Type<unknown> {
  const { selector } = reflectComponentType(example)!
  class Root {}
  Component({ selector: 'app-root', imports: [example], template: `<${selector}></${selector}>` })(
    Root,
  )
  return Root
}

const cases = Object.entries(modules)
  .map(([path, module]) => ({
    name: path.split('/').pop()!.replace(/\.ts$/, ''),
    example: module.Example ?? module.default,
  }))
  .filter(({ name, example }) => example && !NOT_EXAMPLES.has(name))
  .map(({ name, example }) => ({ name, root: asRoot(example!) }))

describe('showcase examples', () => {
  it('finds the examples', () => {
    expect(cases.length).toBeGreaterThan(0)
  })

  it.each(cases)('$name hydrates and keeps the server markup byte for byte', async ({ root }) => {
    const server = await serverRender(root)
    expect(server.messages).toEqual([])
    const hydrated = await hydrate(root, server.html)
    try {
      expect(hydrated.messages).toEqual([])
      expect(hydrated.stats).toMatch(/0 component\(s\) were skipped/)
      expect(normalizeStyles(stripHydrationMarkers(hydrated.firstRender))).toBe(
        normalizeStyles(appMarkup(server.html)),
      )
    } finally {
      hydrated.destroy()
    }
  })
})
