import { RANGE_PRESENTATION_TEXT } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  getMeterGroupItemValueChildren,
  getMeterGroupValueChildren,
  meterGroupItemPrimitive,
  meterGroupPrimitive,
  meterGroupTags,
} from '@hamur/ui-dom/meter-group'
import {
  getProgressGroupItemValueChildren,
  getProgressGroupValueChildren,
  progressGroupItemPrimitive,
  progressGroupPrimitive,
  progressGroupTags,
} from '@hamur/ui-dom/progress-group'
import { getBreadcrumbEntries, getBreadcrumbLabels, getPaginationValueText } from '@hamur/ui-core'
import {
  PAGINATION_ELLIPSIS_TEXT,
  getPaginationPageSizes,
  getPaginationPrimitiveModel,
  paginationPrimitive,
  paginationTags,
} from '@hamur/ui-dom/pagination'
import {
  BREADCRUMB_ELLIPSIS_TEXT,
  BREADCRUMB_SEPARATOR_TEXT,
  breadcrumbPrimitive,
  breadcrumbTags,
} from '@hamur/ui-dom/breadcrumb'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import {
  getStepperItemInfo,
  getStepperTitleStateText,
  getStepperValueValues,
  stepperPrimitive,
  stepperTags,
} from '@hamur/ui-dom/stepper'
import { getOverflowListPrehydrationScript } from '@hamur/ui-dom/overflow-list-prehydration'
import {
  getOverflowListIndicatorState,
  overflowListPrimitive,
  overflowListTags,
} from '@hamur/ui-dom/overflow-list'
import {
  getTimerSegmentLabelText,
  getTimerSegmentText,
  getTimerSeparatorText,
  getTimerValueText,
  timerPrimitive,
  timerTags,
} from '@hamur/ui-dom/timer'
import { NO_RADIO_PARENT } from '@hamur/ui-dom/radio'
import type { RadioApi } from '@hamur/ui-dom/radio'
import {
  segmentGroupItemPrimitive,
  segmentGroupItemTags,
  segmentGroupPrimitive,
  segmentGroupTags,
} from '@hamur/ui-dom/segment-group'
import { segmentGroupIndicatorPrehydrationScript } from '@hamur/ui-dom/segment-group-prehydration'
import { shown } from './lists'
import '../../src/progress-group/index'
import '../../src/meter-group/index'
import '../../src/breadcrumb/index'
import '../../src/pagination/index'
import '../../src/segment-group/index'
import '../../src/timer/index'
import '../../src/overflow-list/index'
import '../../src/stepper/index'

type Text = (view: never, locale: string) => unknown

const HIDDEN =
  '<span role="presentation" style="clip-path: inset(50%); overflow: hidden; white-space: nowrap; border: 0px; padding: 0px; width: 1px; height: 1px; margin: 0px; position: fixed; top: -1px; left: 0px;">' +
  `${RANGE_PRESENTATION_TEXT}</span>`

/**
 * MeterGroup and ProgressGroup: the Label, the Value, a Track of two Indicators and two Items with
 * their labels and values. An Item is its own primitive, so its parts are the `item*` slots here.
 */
function rangeGroup(
  group: Primitive,
  item: Primitive,
  tags: Record<string, string>,
  text: Text,
  itemText: Text,
  label: string,
  entry: string,
): WebBuilder {
  const names = nameOf(group.name)
  const all = { ...tags, item: 'div', itemLabel: 'span', itemValue: 'span' }
  return {
    tags: all,
    nameOf: names,
    authored: [...optionNames(group), 'index'],
    properties: (props) => ({ [names('root')]: authoredOf(group, props).properties }),
    markup({ label: withLabel, ...props }) {
      const instance = serverInstance(group, props)
      const at = partOf(instance, names, all)
      const items = [0, 1].map((index) => {
        const own = serverInstance(item, { root: instance, index })
        const part = partOf(own, (slot) => names(slot === 'root' ? 'item' : `item-${slot}`), {
          root: 'div',
          label: 'span',
          value: 'span',
        })
        const html = part(
          'root',
          {},
          part('label', {}, `${entry} ${index}`).replace(
            /^(<[^ >]+)/,
            `$1 id="${names('item-label')}-${index}"`,
          ) +
            part('value', {}, String(itemText(own.view(undefined) as never, 'en-US') ?? '')) +
            HIDDEN,
        ).replace(/^(<[^ >]+)/, `$1 index="${index}"`)
        own.destroy()
        return html
      })
      const html = element(
        names('root'),
        tags.root,
        partOf(instance, names, all)('root', {}).match(/^<[^ >]+ ([^>]*)>/)?.[1] ?? '',
        (withLabel
          ? at('label', {}, label).replace(/^(<[^ >]+)/, `$1 id="${names('label')}"`)
          : '') +
          at('value', {}, String(text(instance.view(undefined).options as never, 'en-US') ?? '')) +
          at('track', {}, at('indicator', { index: 0 }) + at('indicator', { index: 1 })) +
          items.join(''),
        authoredOf(group, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

const LEVELS = ['Home', 'Docs', 'Components', 'Navigation', 'Breadcrumb']

/** Breadcrumb: the Collection's entries written out, as the author writes the levels. */
function breadcrumb(): WebBuilder {
  const target = breadcrumbPrimitive as unknown as Primitive
  const tags = breadcrumbTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)].filter(
      (name) => !name.startsWith('aria-'),
    ),
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    markup({ collapsed, active, named, ...props }) {
      const instance = serverInstance(target, props)
      const at = partOf(instance, names, tags)
      const labels = getBreadcrumbLabels(props.labels as never)
      const entries = getBreadcrumbEntries(LEVELS, { maxItems: collapsed ? 3 : undefined }, labels)
      const levels = entries.map((entry) => {
        const separator =
          entry.type === 'ellipsis' || !entry.first
            ? at('separator', {}, BREADCRUMB_SEPARATOR_TEXT)
            : ''
        let inner: string
        if (entry.type === 'ellipsis')
          inner = `<button type="button" aria-label="${entry.label}">${at('ellipsis', {}, BREADCRUMB_ELLIPSIS_TEXT)}</button>`
        else if (entry.last && !active) inner = at('page', {}, entry.item)
        else
          inner = at(
            'link',
            { active: entry.last ? true : undefined },
            entry.item,
            ` href="#${entry.index}"`,
          )
        return separator + at('item', {}, inner)
      })
      const html = at(
        'root',
        named ? { 'aria-label': 'You are here' } : {},
        at('list', {}, levels.join('')),
      )
      instance.destroy()
      return html
    },
  }
}

const getPageHref = (page: number) => `#page-${page}`

const paginationOptions = ({ link, roving, unknown, ...props }: Record<string, unknown>) => ({
  ...props,
  totalPages: unknown ? undefined : 10,
  getPageHref: link ? getPageHref : undefined,
  focusMode: roving ? 'roving' : 'tab',
})

/** Pagination: the Collection's entries written out; a control is the author's `<a>` with `getPageHref`. */
function pagination(): WebBuilder {
  const target = paginationPrimitive as unknown as Primitive
  const tags = paginationTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)].filter(
      (name) => !name.startsWith('aria-'),
    ),
    rootOptions: paginationOptions,
    properties: (props) => ({
      [names('root')]: authoredOf(target, paginationOptions(props)).properties,
    }),
    markup(props) {
      const options = paginationOptions(props)
      const instance = serverInstance(target, options)
      const at = shown(instance, partOf(instance, names, tags))
      const control = (slot: string, slotProps: Record<string, unknown>, inner = '') => {
        const html = at(slot, { key: `${slot}-${slotProps.value ?? ''}`, ...slotProps }, inner)
        return props.link
          ? html.replace(/<button(?=[ >])/, '<a').replace('</button>', '</a>')
          : html
      }
      const model = getPaginationPrimitiveModel(instance.state as never, instance.options as never)
      const entries = model.entries
        .map((entry) =>
          entry.type === 'page'
            ? control('item', { value: entry.value }, String(entry.value))
            : at('ellipsis', { position: entry.position }, PAGINATION_ELLIPSIS_TEXT),
        )
        .join('')
      const sizes = getPaginationPageSizes(instance, undefined)
        .map(
          (size) =>
            `<option${size === model.pageSize ? ' selected' : ''} value="${size}">${size}</option>`,
        )
        .join('')
      const html = element(
        names('root'),
        tags.root,
        at('root', {}).match(/^<[^ >]+ ([^>]*)>/)?.[1] ?? '',
        control('first', {}) +
          control('previous', {}) +
          entries +
          control('next', {}) +
          control('last', {}) +
          at('value', {}, getPaginationValueText(model)) +
          at('status', {}) +
          at('pageSize', {}, sizes).replace(/ value="[^"]*"(?=[^<]*>)/, ''),
        authoredOf(target, options).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

const segmentGroupOptions = ({ vertical, ...props }: Record<string, unknown>) => ({
  ...props,
  orientation: vertical ? 'vertical' : 'horizontal',
})

/** SegmentGroup: the Indicator and the Items `a` and `b`, each linked to the group as it binds. */
function segmentGroup(): WebBuilder {
  const target = segmentGroupPrimitive as unknown as Primitive
  const itemTarget = segmentGroupItemPrimitive as unknown as Primitive
  const names = nameOf(target.name)
  const tags: Record<string, string> = { ...segmentGroupTags, item: segmentGroupItemTags.root }
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...optionNames(itemTarget)],
    properties: ({ itemDisabled: _, field: __, prehydrate: ___, ...props }) => ({
      [names('root')]: authoredOf(target, segmentGroupOptions(props)).properties,
      [`${names('root')} > ${names('item')}:nth-of-type(1)`]: { value: 'a' },
      [`${names('root')} > ${names('item')}:nth-of-type(2)`]: { value: 'b' },
    }),
    markup({ itemDisabled, field: _, prehydrate, ...props }) {
      const options = segmentGroupOptions(props)
      const group = serverInstance(target, options)
      const at = partOf(group, names, tags)
      const items = [
        { value: 'a', text: 'A' },
        { value: 'b', text: 'B', disabled: itemDisabled ? true : undefined },
      ].map(({ text, ...own }) => {
        const instance = serverInstance(itemTarget, own)
        const api = instance.api as RadioApi
        api.setGroup(group as never)
        api.setParent({ ...NO_RADIO_PARENT, itemDisabled: undefined })
        const html = element(
          names('item'),
          tags.item,
          attributesOf(instance, 'root'),
          text,
          own.disabled ? 'disabled' : '',
        )
        instance.destroy()
        return html
      })
      const present = group.part('indicator' as never, {} as never).evaluate({} as never).present
      const script =
        prehydrate && present ? `<script>${segmentGroupIndicatorPrehydrationScript}</script>` : ''
      const html = element(
        names('root'),
        tags.root,
        attributesOf(group, 'root'),
        at('indicator', {}) + script + items.join(''),
        `aria-label="View" ${authoredOf(target, options).attributes}`.trim(),
      )
      group.destroy()
      return html
    },
  }
}

const timerOptions = ({
  elapsed,
  defaultElapsed,
  label: _,
  segments: __,
  ...props
}: Record<string, unknown>) => ({
  ...props,
  value: elapsed === undefined ? undefined : { elapsed, startedAt: null },
  defaultValue:
    defaultElapsed === undefined ? undefined : { elapsed: defaultElapsed, startedAt: null },
})

/** Timer: the Label or a named Value, its two texts (or the Segments), two Triggers and the status. */
function timer(): WebBuilder {
  const target = timerPrimitive as unknown as Primitive
  const tags = timerTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), 'unit', 'action'],
    properties: (props) => ({
      [names('root')]: authoredOf(target, timerOptions(props)).properties,
    }),
    markup(props) {
      const options = timerOptions(props)
      const instance = serverInstance(target, options)
      const at = partOf(instance, names, tags)
      const { state, options: flags } = instance.view(undefined) as unknown as {
        state: never
        options: never
      }
      const unit = (slot: string, value: string, text: unknown) =>
        element(
          names(slot),
          tags[slot],
          attributesOf(instance, slot, { unit: value }),
          String(text ?? ''),
          `unit="${value}"`,
        )
      const texts = getTimerValueText(state, flags)
      const drawn = props.segments
        ? unit('segment', 'minutes', getTimerSegmentText(state, flags, 'minutes')) +
          unit('segmentLabel', 'minutes', getTimerSegmentLabelText(state, flags, 'minutes')) +
          at('separator', {}, String(getTimerSeparatorText(state, flags) ?? '')) +
          unit('segment', 'seconds', getTimerSegmentText(state, flags, 'seconds'))
        : texts.formatted
      const value = at(
        'value',
        props.label ? {} : { 'aria-label': 'Time left' },
        at('valueSpoken', {}, texts.spoken) + at('valueDrawn', {}, drawn),
      )
      const trigger = (action: string, text: string) =>
        at('trigger', { action, text: text || undefined }, text).replace(
          /^(<[^ >]+)/,
          `$1 action="${action}"`,
        )
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        (props.label
          ? at('label', {}, 'Time left').replace(/^(<[^ >]+)/, `$1 id="${names('label')}"`)
          : '') +
          value +
          trigger('toggle', '') +
          trigger('reset', 'Reset') +
          at('status', {}),
        authoredOf(target, options).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

/** OverflowList: five Items (the third pinned) and an Indicator around the author's button. */
function overflowList(): WebBuilder {
  const target = overflowListPrimitive as unknown as Primitive
  const tags = overflowListTags as Record<string, string>
  const names = nameOf('overflow-list')
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target), 'value'],
    properties: ({ alwaysVisible: _, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ alwaysVisible, ...props }) {
      const instance = serverInstance(target, props)
      const at = partOf(instance, names, tags)
      const items = ['A', 'B', 'C', 'D', 'E'].map((value, index) =>
        at(
          'item',
          { key: { value }, value, pinned: index === 2 || undefined, priority: index % 2 },
          value,
        ).replace(/^(<[^ >]+)/, `$1 value="${value}"`),
      )
      const visible = alwaysVisible ? true : undefined
      const { state, options } = instance.view(undefined) as unknown as {
        state: never
        options: never
      }
      const { hiddenCount, label } = getOverflowListIndicatorState(state, options, visible)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        items.join('') +
          at(
            'indicator',
            { alwaysVisible: visible },
            `<button type="button" aria-label="${label}">+${hiddenCount}</button>`,
          ) +
          (props.renderBeforeHydration
            ? `<script>${getOverflowListPrehydrationScript({
                collapseFrom: (props.collapseFrom as 'start' | 'end' | undefined) ?? 'end',
                maxVisibleItems: props.maxVisibleItems as number | undefined,
              })}</script>`
            : ''),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

const STEPS = ['address', 'shipping', 'payment']

const valued = (html: string, value: string) => html.replace(/^(<[^ >]+)/, `$1 value="${value}"`)

const stepperOptions = ({
  completed: _,
  invalid: __,
  href,
  keepMounted: ___,
  ...props
}: Record<string, unknown>) => ({
  ...props,
  getStepHref: href ? (step: string) => `/checkout/${step}` : undefined,
})

const stepProps = (props: Record<string, unknown>, index: number) => ({
  value: STEPS[index],
  completed: index === 0 && props.completed ? true : undefined,
  invalid: index === 1 && props.invalid ? true : undefined,
})

/** Stepper: three steps in a List, their Panels, Back, Continue, the Value and the status after it. */
function stepper(): WebBuilder {
  const target = stepperPrimitive as unknown as Primitive
  const tags = stepperTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target), 'value'].filter(
      (name) => !name.startsWith('aria-'),
    ),
    properties: (props) => ({
      [names('root')]: authoredOf(target, stepperOptions(props)).properties,
      ...Object.fromEntries(
        STEPS.map((_, index) => [
          `${names('list')} > ${names('item')}:nth-of-type(${index + 1})`,
          stepProps(props, index),
        ]),
      ),
    }),
    markup(props) {
      const options = stepperOptions(props)
      const instance = serverInstance(target, options)
      const at = partOf(instance, names, tags)
      const { state, options: flags } = instance.view(undefined) as unknown as {
        state: never
        options: never
      }
      const tabs = props.pattern === 'tabs'
      const link = !tabs && Boolean(props.href)
      const panel = (step: string) =>
        valued(
          shown(instance, at)(
            'panel',
            { value: step, key: `panel-${step}`, keepMounted: Boolean(props.keepMounted) },
            `${step} form`,
          ),
          step,
        ).replace(/^(<[^ >]+)/, props.keepMounted ? '$1' : '$1 keep-mounted="false"')
      const items = STEPS.map((step, index) => {
        const own = stepProps(props, index)
        const item = { value: step }
        const info = getStepperItemInfo(state, flags, item)
        const titleState = getStepperTitleStateText(state, flags, item)
        const content =
          at('indicator', { item }, info.index >= 0 ? String(info.index + 1) : '') +
          at('title', { item }, step + (titleState ? at('titleState', {}, titleState) : '')) +
          (index === 1 ? at('description', { item }, 'Where it goes') : '')
        return valued(
          at(
            'item',
            own,
            at(link ? 'link' : 'trigger', { item, key: `trigger-${step}` }, content) +
              (index < STEPS.length - 1 ? at('separator', { item }) : '') +
              (tabs ? '' : panel(step)),
          ),
          step,
        )
      })
      const html =
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          at('list', { 'aria-label': 'Checkout' }, items.join('')).replace(
            /^(<[^ >]+)/,
            '$1 aria-label="Checkout"',
          ) +
            (tabs ? STEPS.map(panel).join('') : '') +
            at('previous', {}, 'Back') +
            at('next', {}, 'Continue') +
            at('value', {}, getStepperValueValues(state, flags).text ?? ''),
          authoredOf(target, options).attributes,
        ) + at('status', {})
      instance.destroy()
      return html
    },
  }
}

export const navigationBuilders = (): Record<string, WebBuilder> => ({
  stepper: stepper(),
  'overflow-list': overflowList(),
  timer: timer(),
  'segment-group': segmentGroup(),
  pagination: pagination(),
  breadcrumb: breadcrumb(),
  'progress-group': rangeGroup(
    progressGroupPrimitive as unknown as Primitive,
    progressGroupItemPrimitive as unknown as Primitive,
    progressGroupTags,
    getProgressGroupValueChildren as never,
    getProgressGroupItemValueChildren as never,
    'Upload',
    'Part',
  ),
  'meter-group': rangeGroup(
    meterGroupPrimitive as unknown as Primitive,
    meterGroupItemPrimitive as unknown as Primitive,
    meterGroupTags,
    getMeterGroupValueChildren as never,
    getMeterGroupItemValueChildren as never,
    'Storage',
    'Entry',
  ),
})
