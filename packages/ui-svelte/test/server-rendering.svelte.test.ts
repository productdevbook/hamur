import type { Component } from 'svelte'
import { describe, expect, it } from 'vitest'
import { checkServerRendering } from './ssr/hydration'

/**
 * Every ported component's basic composition (`test/ssr/compositions`, the `Open` ones with the
 * popup open from the start) renders with `render` from `svelte/server` without the browser
 * globals, renders the same markup twice, hydrates without a Svelte warning, leaves the server
 * markup as it is while hydrating, and settles to the tree a client-only render shows.
 */
type Modules = Record<string, Component<any>>

const client: Modules = import.meta.glob('./ssr/compositions/*.svelte', {
  eager: true,
  import: 'default',
})
const server: Modules = import.meta.glob('./ssr/compositions/*.svelte', {
  eager: true,
  import: 'default',
  query: '?bnssr',
})

// Rendered by `Toast` (the list of a viewport), not on its own.
const PARTS = new Set(['./ssr/compositions/ToastList.svelte'])
const compositions = Object.keys(client)
  .filter((file) => !PARTS.has(file))
  .map((file) => ({ name: file.replace(/^.*\/|\.svelte$/g, ''), file }))

describe('server rendering and hydration', () => {
  it('covers every ported component', () => {
    const components = Object.keys(import.meta.glob('../src/*/index.ts', { eager: false })).map(
      (file) => file.split('/')[2],
    )
    const covered = new Set(
      compositions.flatMap(({ name }) => [
        // The Radio composition is a RadioGroup of radios.
        ...(name === 'Radio' ? ['radio-group'] : []),
        name
          .replace(/Open$/, '')
          .replace(/^UseMediaQuery$/, 'UnstableUseMediaQuery')
          .replace(/^CSP/, 'Csp')
          .replace(/^OTP/, 'Otp')
          .replace(/[A-Z]/g, (letter, index) => `${index ? '-' : ''}${letter.toLowerCase()}`),
      ]),
    )
    // Subpaths that render nothing: the styled Carousel's Embla plugin.
    const renderless = new Set(['unstable-carousel-controls'])
    expect(
      components.filter((component) => !covered.has(component) && !renderless.has(component)),
    ).toEqual([])
  })

  it.each(compositions)('$name', async ({ file }) => {
    const result = await checkServerRendering(server[file], client[file])
    expect(result.report.deterministic).toBe(true)
    expect(result.report.warnings).toEqual([])
    expect(result.hydratedHtml).toBe(result.parsedHtml)
    expect(result.hydratedTree).toBe(result.clientTree)
  })
})
