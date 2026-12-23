import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  availabilityGridPrimitive,
  availabilityGridTags,
  availabilityGridTree,
  getAvailabilityGridData,
  getAvailabilityGridDayText,
  getAvailabilityGridLevelText,
  getAvailabilityGridTimeText,
} from '@hamur/ui-dom/availability-grid'
import {
  attributesOf,
  authoredOf,
  nameOf,
  optionNames,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/availability-grid/index'

const ROOT = availabilityGridPrimitive as unknown as Primitive
const NOOP = () => {}
const WRAPPED = /^(?:table|thead|tbody|tr|th|td|button)$/

/** A part's element: its attributes on the native element it wraps, else on itself. */
function partOf(
  instance: AnyInstance,
  names: (slot: string) => string,
  tags: Record<string, string>,
) {
  return (slot: string, props: Record<string, unknown> = {}, inner = '') => {
    if (!instance.part(slot as never, props as never).evaluate(props as never).present) return ''
    const attrs = attributesOf(instance, slot, props)
    const own = Object.entries(props)
      .filter(([key]) => key !== 'key')
      .map(([key, value]) => ` ${key}="${value}"`)
      .join('')
    const tag = tags[slot]
    return WRAPPED.test(tag)
      ? `<${names(slot)}${own}><${tag}${attrs ? ` ${attrs}` : ''}>${inner}</${tag}></${names(slot)}>`
      : `<${names(slot)}${own} ${attrs}>${inner}</${names(slot)}>`
  }
}

/** A header: its `<th>` around the `<button>` that holds the text. */
function headerOf(instance: AnyInstance, names: (slot: string) => string) {
  return (slot: 'dayHeader' | 'timeHeader', props: Record<string, unknown>, text: string) => {
    const button = slot === 'dayHeader' ? 'dayButton' : 'timeButton'
    const own = Object.entries(props)
      .map(([key, value]) => ` ${key}="${value}"`)
      .join('')
    const th = attributesOf(instance, slot, props)
    const attrs = attributesOf(instance, button, props)
    return `<${names(slot)}${own}><th ${th}><button ${attrs}>${text}</button></th></${names(slot)}>`
  }
}

/**
 * The tree of `availabilityGridTree`: the Grid's header and body, the ActiveCell and the Legend of
 * five levels, with the status region last.
 */
function availabilityGrid(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = availabilityGridTags as Record<string, string>
  const fixed = availabilityGridTree.root.props as Record<string, unknown>
  const optionsOf = (props: Record<string, unknown>) => ({
    ...fixed,
    ...props,
    onValueChange: 'value' in props ? NOOP : undefined,
  })
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ROOT)],
    properties: (props) => ({
      [names('root')]: authoredOf(ROOT, optionsOf(props)).properties,
    }),
    markup(props) {
      const options = optionsOf(props)
      const instance = serverInstance(ROOT, options)
      const at = partOf(instance, names, tags)
      const headerAt = headerOf(instance, names)
      const view = instance.view(undefined)
      const state = view.state as never
      const opts = view.options as never
      const layout = getAvailabilityGridData(state, opts)
      const header = at(
        'gridHeader',
        {},
        at(
          'gridRow',
          {},
          '<td></td>' +
            layout.days
              .map(({ day }) =>
                headerAt('dayHeader', { day }, getAvailabilityGridDayText(state, opts, day)),
              )
              .join(''),
        ),
      )
      const body = at(
        'gridBody',
        {},
        layout.rows
          .map(({ time }) =>
            at(
              'gridRow',
              {},
              headerAt('timeHeader', { time }, getAvailabilityGridTimeText(state, opts, time)) +
                layout.days.map(({ day }) => at('cell', { day, time })).join(''),
            ),
          )
          .join(''),
      )
      const legend = at(
        'legend',
        {},
        [0, 1, 2, 3, 4]
          .map((level) =>
            at(
              'legendItem',
              { key: String(level), level },
              getAvailabilityGridLevelText(state, opts, level),
            ),
          )
          .join(''),
      )
      const root = names('root')
      const html = `<${root} ${authoredOf(ROOT, optionsOf(props)).attributes} ${attributesOf(
        instance,
        'root',
      )}>${at('grid', {}, header + body) + at('activeCell', {}) + legend + at('status', {})}</${root}>`
      instance.destroy()
      return html
    },
  }
}

export const availabilityGridBuilders = (): Record<string, WebBuilder> => ({
  'availability-grid': availabilityGrid(),
})
