import { expect, it } from 'vitest'
import { commands } from 'vitest/browser'
import { defaultKey } from '@hamur/ui-core/primitive/index'
import { pickerScope } from '../src/internals/color-picker-scope'
import type { PickerScope } from '../src/internals/color-picker-scope'
import { instanceOf } from '../src/internals/primitive'
import { builders, webTemplate } from './ssr-html/builders'
import { upgradeLogs } from './ssr-html/upgrade'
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
      for (const message of upgradeLogs(records)) logged.push(message)
    })
    observer.observe(host, { attributes: true, attributeOldValue: true, subtree: true })
    const template = webTemplate(build, markup, state.props)
    const element = template.content.querySelector(`hamur-${component}`)
    if (!element) throw new Error(`${component} ${state.name}: missing root`)
    host.append(template.content)
    await settle()
    await settle()
    observer.disconnect()
    const instance = instanceOf(element)
    if (!instance) throw new Error(`${component} ${state.name}: root did not upgrade`)
    const options = instance.options as Record<string, unknown>
    const expected = build.rootOptions?.(state.props) ?? state.props
    for (const [key, descriptor] of Object.entries(instance.primitive.options)) {
      const prop = descriptor.controlled && expected[key] === undefined ? defaultKey(key) : key
      const value = expected[prop]
      if (!(prop in expected) && !(key in expected)) continue
      const label = `${component} ${state.name}: ${prop}`
      if (component === 'toggle' && state.props.group && key === 'pressed') {
        const button = element.querySelector('button')
        expect(button?.getAttribute('aria-pressed'), label).toBe(String(value))
        continue
      }
      const actual = options[descriptor.controlled ? defaultKey(key) : key]
      if (key === 'filter' && component === 'menu') {
        if (value) {
          const provider = element.closest('hamur-menu-filter-provider')!
          expect(actual, label).toMatchObject({
            filter: provider.filter,
            value: provider.value,
            defaultValue: provider.defaultValue,
            autoHighlight: provider.autoHighlight ?? false,
            locale: provider.locale,
          })
        } else expect(actual, label).toBeUndefined()
      } else if (
        key === 'picker' &&
        (component === 'color-swatch' || component === 'color-swatch-picker')
      ) {
        const scope = pickerScope(element)?.value as PickerScope | undefined
        expect(actual, label).toBe(scope?.model)
        if (value) {
          const color = component === 'color-swatch' ? '#336699' : '#00ff00'
          expect(actual, label).toHaveProperty('value', color)
        } else expect(actual, label).toBeUndefined()
      } else if (typeof value === 'function') expect(actual, label).toBe(value)
      else {
        const effective = (option: unknown) => (option === undefined ? descriptor.default : option)
        expect(effective(actual), label).toEqual(effective(value))
      }
    }
    host.remove()
    hydration[state.name] = logged
  }
  await node.ssrHtmlOutput(`.${component}`, JSON.stringify(html))
  await node.ssrHtmlOutput(`.${component}.hydration`, JSON.stringify(hydration))
})
