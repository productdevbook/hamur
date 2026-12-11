import { Component, reflectComponentType } from '@angular/core'
import type { Type } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { hydrate, putServerHtml, serverRender } from './ssr/harness'

declare global {
  interface ImportMeta {
    glob<T>(pattern: string | string[], options: { eager: true }): Record<string, T>
  }
}

const modules = import.meta.glob<{ default?: Type<unknown> }>(
  '../../../apps/ui-examples/app/islands/angular/*.ts',
  { eager: true },
)

const kept = [
  'DateFieldLocale',
  'InfiniteScrollVirtualized',
  'JsonTreeView',
  'JsonTreeViewControlled',
  'JsonTreeViewLarge',
  'JsonTreeViewSearch',
  'JsonTreeViewToolbar',
  'JsonTreeViewTypes',
  'JsonTreeViewVirtualized',
  'Virtualizer',
  'VirtualizerChat',
  'VirtualizerDataTable',
  'VirtualizerListbox',
  'VirtualizerScrollToIndex',
]

function asRoot(example: Type<unknown>): Type<unknown> {
  const { selector } = reflectComponentType(example)!
  class Root {}
  Component({ selector: 'app-root', imports: [example], template: `<${selector}></${selector}>` })(
    Root,
  )
  return Root
}

describe('hydration keeps the server elements', () => {
  it.each(kept)('%s', async (name) => {
    const example = modules[`../../../apps/ui-examples/app/islands/angular/${name}.ts`]?.default
    expect(example).toBeDefined()
    const root = asRoot(example!)
    const server = await serverRender(root)
    putServerHtml(server.html)
    const nodes = [...document.body.querySelectorAll('*')]
      .filter((node) => node.localName !== 'script')
      .map((node) => [node, node.parentElement] as const)
    const hydrated = await hydrate(root, null)
    // Angular drops the views it did not claim after the first stable render.
    await new Promise((resolve) => setTimeout(resolve, 100))
    try {
      const marked = new Set(nodes.map(([node]) => node))
      const parents = new Map(nodes)
      const anchor = (node: Element) => {
        let at = parents.get(node) ?? null
        while (at && !at.isConnected) at = parents.get(at) ?? null
        return at
      }
      const replaced = nodes.filter(([node]) => {
        const at = !node.isConnected && anchor(node)
        return !!at && [...at.children].some((child) => !marked.has(child))
      })
      expect(hydrated.messages).toEqual([])
      expect(replaced.length * 10).toBeLessThanOrEqual(nodes.length)
    } finally {
      hydrated.destroy()
    }
  })
})
