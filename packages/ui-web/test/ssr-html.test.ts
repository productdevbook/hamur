import { expect, it } from 'vitest'
import { commands } from 'vitest/browser'
import { builders } from './ssr-html/builders'
import { fiveMarkup } from './ssr-html/five'

/**
 * The web column of the server HTML parity (`scripts/ui/ssr-html/ssr-html.ts`): each state of each
 * component of `SSR_HTML_IN` as a server template, in the form of the five frameworks, written to
 * `SSR_HTML_OUT.<component>`; then the template upgraded in the page, and every attribute the
 * server wrote that the upgrade wrote again in `SSR_HTML_OUT.<component>.hydration`. Not a test of
 * the package: it runs only when the script sets the input.
 */
const node = commands as unknown as {
  ssrHtmlInput(): Promise<string>
  ssrHtmlOutput(suffix: string, text: string): Promise<void>
}
const jobs = JSON.parse(await node.ssrHtmlInput()) as {
  component: string
  states: { name: string; props: Record<string, unknown> }[]
}[]

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

it.each(jobs)('renders every state of $component as a template', async ({ component, states }) => {
  const build = builders[component]
  expect(build, `no web builder for ${component}`).toBeDefined()
  const html: Record<string, string> = {}
  const hydration: Record<string, string[]> = {}
  for (const state of states) {
    const markup = build.markup(state.props)
    html[state.name] = fiveMarkup(
      markup,
      build.tags,
      build.nameOf,
      build.authored,
      typeof build.transparent === 'function' ? build.transparent(state.props) : build.transparent,
      build.native,
    )
    const host = document.createElement('div')
    document.body.append(host)
    const logged: string[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records)
        if (record.type === 'attributes' && record.oldValue !== null)
          logged.push(
            `${(record.target as Element).localName}: the upgrade wrote ${record.attributeName} again`,
          )
    })
    observer.observe(host, { attributes: true, attributeOldValue: true, subtree: true })
    const template = document.createElement('template')
    template.innerHTML = markup
    for (const [selector, values] of Object.entries(build.properties?.(state.props) ?? {}))
      for (const target of template.content.querySelectorAll(selector))
        Object.assign(target, values)
    host.append(template.content)
    await settle()
    await settle()
    observer.disconnect()
    host.remove()
    hydration[state.name] = logged
  }
  await node.ssrHtmlOutput(`.${component}`, JSON.stringify(html))
  await node.ssrHtmlOutput(`.${component}.hydration`, JSON.stringify(hydration))
})
