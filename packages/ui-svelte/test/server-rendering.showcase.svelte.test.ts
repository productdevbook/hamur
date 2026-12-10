import type { Component } from 'svelte'
import { describe, expect, it } from 'vitest'
import { components, fileOf } from '../../../apps/ui-showcase/src/site'
import { checkServerRendering } from './ssr/hydration'

/**
 * The showcase site's Svelte examples (`apps/ui-showcase/src/examples/svelte`, and the ones moved
 * to `apps/ui-examples/app/islands/svelte`), read as they are: each renders on the server, hydrates without a warning and without changing the server
 * markup, and settles to the tree a client-only render shows.
 */
type Modules = Record<string, Component<any>>

const client: Modules = import.meta.glob(
  [
    '../../../apps/ui-showcase/src/examples/svelte/*.svelte',
    '../../../apps/ui-examples/app/islands/svelte/*.svelte',
  ],
  {
    eager: true,
    import: 'default',
  },
)
const server: Modules = import.meta.glob(
  [
    '../../../apps/ui-showcase/src/examples/svelte/*.svelte',
    '../../../apps/ui-examples/app/islands/svelte/*.svelte',
  ],
  {
    eager: true,
    import: 'default',
    query: '?bnssr',
  },
)

// The compare page passes these to its controlled examples.
const PROPS: Record<string, Record<string, unknown>> = {
  CompareDialog: { open: false, onOpenChange: () => {} },
}

// The files the site mounts on its own; the rest (`ToastList`) are pieces another example renders.
const MOUNTED = new Set([...components.map(fileOf), ...Object.keys(PROPS)])

const examples = Object.keys(client)
  .map((file) => {
    const name = file.replace(/^.*\/|\.svelte$/g, '')
    return { name, file, props: PROPS[name] ?? {} }
  })
  .filter(({ name }) => MOUNTED.has(name))

describe('showcase examples: server rendering and hydration', () => {
  it('finds the examples', () => {
    expect(examples.length).toBeGreaterThan(0)
  })

  it.each(examples)('$name', async ({ file, props }) => {
    const result = await checkServerRendering(server[file], client[file], props)
    expect(result.report.deterministic).toBe(true)
    expect(result.report.warnings).toEqual([])
    expect(result.hydratedHtml).toBe(result.parsedHtml)
    expect(result.hydratedTree).toBe(result.clientTree)
  })
})
