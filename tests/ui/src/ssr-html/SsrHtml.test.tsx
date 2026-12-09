import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { act } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { builders } from './builders'

/**
 * Server-renders each state of each component of `SSR_HTML_IN` (a list, written by
 * `scripts/ui/parity/ssr-html.ts`) and writes the markup of every state to `SSR_HTML_OUT.<component>`,
 * then hydrates it and writes what the hydration logged (console errors and warnings, a rejection)
 * per state to `SSR_HTML_OUT.<component>.hydration`. One run takes every component, so the
 * framework's test project starts once. Not part of any component's run: the layer picks it
 * up only for `NEUTRAL_COMPONENTS=ssr-html` (`HAMUR_COMPONENTS` for react-next).
 */
const { renderToString } = createRenderer()

// jsdom has no Element.scrollTo; Angular's hydrating render re-inserts the server's prehydration script, which calls it.
if (typeof Element.prototype.scrollTo !== 'function') Element.prototype.scrollTo = () => {}

const input = process.env.SSR_HTML_IN
const output = process.env.SSR_HTML_OUT
if (!input || !output) {
  throw new Error('Base UI test: run this file through scripts/ui/parity/ssr-html.ts.')
}
const jobs = JSON.parse(readFileSync(input, 'utf8')) as {
  component: string
  states: { name: string; props: Record<string, unknown> }[]
}[]

it.each(jobs)('renders every state of $component on the server', async ({ component, states }) => {
  const build = builders[component]
  expect(build, `no builder for ${component}`).toBeDefined()
  const html: Record<string, string> = {}
  const hydration: Record<string, string[]> = {}
  for (const state of states) {
    const host = document.createElement('div')
    document.body.append(host)
    const { container, hydrate } = await renderToString(build(state.props), { container: host })
    html[state.name] = container.innerHTML
    const logged: string[] = []
    const error = vi.spyOn(console, 'error').mockImplementation((...args) => {
      logged.push(args.map(String).join(' '))
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation((...args) => {
      logged.push(args.map(String).join(' '))
    })
    let hydrated: { unmount?: () => void } | undefined
    try {
      await act(async () => {
        hydrated = (await hydrate()) as typeof hydrated
        // A popup's first positioning pass resolves after the hydration commits, and what it
        // renders can start the next (Select's item-aligned fallback in jsdom): they settle here.
        await new Promise((resolve) => {
          setTimeout(resolve, 0)
        })
      })
    } catch (cause) {
      logged.push(String((cause as Error)?.message ?? cause))
    } finally {
      error.mockRestore()
      warn.mockRestore()
      // Each state's app and host go before the next state: the apps left in the document make
      // every later state dearer (Angular's change detection walks them all).
      try {
        hydrated?.unmount?.()
      } catch (cause) {
        logged.push(String((cause as Error)?.message ?? cause))
      }
      host.remove()
    }
    hydration[state.name] = logged
  }
  writeFileSync(`${output}.${component}`, JSON.stringify(html))
  writeFileSync(`${output}.${component}.hydration`, JSON.stringify(hydration))
})
