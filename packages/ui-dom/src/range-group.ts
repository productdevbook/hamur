import type { ProgressStatus, RangeGroupLayout } from '@hamur/ui-core'
import { getMeterValues } from '@hamur/ui-core/meter'
import { definePrimitive, defineOptions, linked, opt, ref } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Linked } from '@hamur/ui-core/primitive/index'
import {
  getProgressStatusAttributes,
  getProgressValues,
  getProgressValueText,
} from '@hamur/ui-core/progress'
import { styleToString } from '@hamur/ui-core/props'
import { formatRangeValue, getRangeLocale } from '@hamur/ui-core/range'
import {
  getRangeGroupAmount,
  getRangeGroupIndexWarning,
  getRangeGroupIndicatorStyle,
  getRangeGroupLayout,
  getRangeGroupTotal,
  getRangeGroupWarnings,
} from '@hamur/ui-core/range-group'
import { warn } from '@hamur/ui-utils/warn'

/**
 * MeterGroup and ProgressGroup as primitives (decision 55, `docs/design/log/meter-group.md`):
 * one factory, `progress` telling them apart. The group is the root, its label, its total value,
 * its track and its indicators (each by its `index` prop); each Item is a nested instance linked
 * to the group (its internal `root` option), a `meter` or `progressbar` with its own label and
 * value.
 */

const NO_ENTRIES: readonly number[] = []
const on = (value: boolean) => (value ? '' : undefined)

interface GroupOptions {
  value: readonly number[] | null
  max: number
  format: Intl.NumberFormatOptions | undefined
  locale: Intl.LocalesArgument | undefined
  getAriaValueText: ((formattedValue: string, value: any, index: number) => string) | undefined
}

export interface GroupView {
  readonly hydrated: boolean
  readonly labels: number
}

const layouts = new WeakMap<readonly number[], Map<number, RangeGroupLayout>>()

/** The layout of a `value` and `max`, kept while that `value` array lives. */
function layoutOf(options: GroupOptions): RangeGroupLayout {
  const value = options.value ?? NO_ENTRIES
  let byMax = layouts.get(value)
  if (!byMax) layouts.set(value, (byMax = new Map()))
  let layout = byMax.get(options.max)
  if (!layout) byMax.set(options.max, (layout = getRangeGroupLayout(value, options.max)))
  return layout
}

/** The group's status: `null` is indeterminate, a total at or past `max` complete. */
function statusOf(options: GroupOptions): ProgressStatus {
  if (options.value == null) return 'indeterminate'
  return layoutOf(options).total >= options.max ? 'complete' : 'progressing'
}

/** What an item reads: its entry (`null` while indeterminate), and the text and numbers of it. */
function itemValues(progress: boolean, group: GroupOptions, index: number, locale: unknown) {
  const loc = locale as Intl.LocalesArgument
  if (progress) {
    const entry = group.value == null ? null : (group.value[index] ?? null)
    const values = getProgressValues(
      group.value == null ? null : getRangeGroupAmount(entry),
      0,
      group.max,
      loc,
      group.format,
    )
    return {
      entry,
      clampedValue: values.clampedValue,
      percentageValue: values.percentageValue,
      formattedValue: values.formattedValue,
      defaultText: values.defaultAriaValueText,
    }
  }
  const entry = group.value![index] as number
  const values = getMeterValues(getRangeGroupAmount(entry), 0, group.max, loc, group.format)
  return { ...values, entry, defaultText: values.formattedValue }
}

/** The text the group's Value shows, from the children function when given. */
function groupValueChildren<T>(
  progress: boolean,
  options: GroupOptions,
  locale: Intl.LocalesArgument | undefined,
  children?: ((formattedValue: any, value: any) => T) | null,
): T | string | null {
  const { total } = layoutOf(options)
  const formatted = getRangeGroupTotal(total, options.max, locale, options.format)
  if (!progress) return typeof children === 'function' ? children(formatted, total) : formatted
  const status = statusOf(options)
  const indeterminate = status === 'indeterminate'
  const { argument, display } = getProgressValueText(status, indeterminate ? '' : formatted)
  return typeof children === 'function' ? children(argument, indeterminate ? null : total) : display
}

/** The text an Item's Value shows, from the children function when given. */
function itemValueChildren<T>(
  progress: boolean,
  group: GroupOptions,
  index: number,
  locale: Intl.LocalesArgument | undefined,
  children?: ((formattedValue: any, value: any) => T) | null,
): T | string | null {
  const values = itemValues(progress, group, index, locale)
  const formatted = formatRangeValue(
    values.clampedValue,
    values.percentageValue,
    locale,
    group.format,
  )
  if (!progress) {
    return typeof children === 'function' ? children(formatted, values.entry) : formatted
  }
  const { argument, display } = getProgressValueText(statusOf(group), formatted)
  return typeof children === 'function' ? children(argument, values.entry) : display
}

const own = (_: unknown, opts: GroupOptions) => opts
const indicatorEntry = (opts: GroupOptions, index: number) =>
  opts.value == null ? undefined : layoutOf(opts).entries[index]

interface Registry {
  readonly items: Map<number, number>
  scheduled: boolean
}

const registries = new WeakMap<object, Registry>()
const registryOf = (instance: AnyInstance) => {
  let registry = registries.get(instance)
  if (!registry) registries.set(instance, (registry = { items: new Map(), scheduled: false }))
  return registry
}

/** The group's development warnings, after the parts of a render bound (`warn` logs once). */
function scheduleWarnings(component: string, instance: AnyInstance) {
  const registry = registryOf(instance)
  if (registry.scheduled) return
  registry.scheduled = true
  queueMicrotask(() => {
    registry.scheduled = false
    const { value } = instance.options as unknown as GroupOptions
    if (instance.destroyed || value == null) return
    for (const message of getRangeGroupWarnings(component, value.length, registry.items.keys())) {
      warn(message)
    }
  })
}

export interface RangeGroupApi {
  /** Counts a mounted Label, which names the root; returns its removal. */
  label(): () => void
  /** Counts a mounted Item's `index`, for the development warnings; returns its removal. */
  registerItem(index: number): () => void
  /** The root's element (its `bind`): runs the development warnings on each change. */
  watchWarnings(): () => void
}

export interface RangeGroupItemApi {
  /** Counts a mounted ItemLabel, which names the Item; returns its removal. */
  label(): () => void
}

/** Builds the group and item primitives of MeterGroup (`progress` false) or ProgressGroup. */
export function defineRangeGroup<const Name extends 'meter-group' | 'progress-group'>(
  name: Name,
  progress: boolean,
  defaults: { max: number },
) {
  const component = progress ? 'ProgressGroup' : 'MeterGroup'
  const options = defineOptions({
    value: opt.value<readonly number[] | null>(
      progress
        ? {
            required: true,
            doc: 'The amounts, in segment order. The group is indeterminate when value is `null`. An entry that\nis not a finite number, or is negative, counts as `0`.',
          }
        : {
            required: true,
            doc: 'The amounts, in segment order. An entry that is not a finite number, or is negative, counts\nas `0`.',
          },
    ),
    max: opt.number(
      progress
        ? { default: defaults.max, doc: 'The amount the task completes at.' }
        : { default: defaults.max, doc: 'The capacity every value is measured against.' },
    ),
    format: opt.value<Intl.NumberFormatOptions>({
      doc: 'Options to format each value and the total.',
    }),
    locale: opt.value<Intl.LocalesArgument>({
      doc: "The locale used by `Intl.NumberFormat` when formatting the values.\nDefaults to the user's runtime locale.\nWhen server rendering, `en-US` is used until hydration.",
    }),
    getAriaValueText: opt.callback<(formattedValue: string, value: any, index: number) => string>(
      progress
        ? {
            doc: 'A function that returns the `aria-valuetext` of each item, from its formatted value, its entry\nin `value` (`null` while indeterminate) and its index.',
          }
        : {
            doc: 'A function that returns the `aria-valuetext` of each item, from its formatted value, its entry\nin `value` and its index.',
          },
    ),
  })

  const statusAttr = (group: GroupOptions | undefined): Record<string, string | undefined> =>
    progress && group ? (getProgressStatusAttributes(statusOf(group)) ?? {}) : {}
  const statusAttrs = progress
    ? {
        'data-progressing': (g: GroupOptions | undefined) => statusAttr(g)['data-progressing'],
        'data-complete': (g: GroupOptions | undefined) => statusAttr(g)['data-complete'],
        'data-indeterminate': (g: GroupOptions | undefined) => statusAttr(g)['data-indeterminate'],
      }
    : {}
  /** The attributes of the group's state, written from its options (`of` reads them). */
  const groupAttrs = <St>(of: (state: St, options: any) => GroupOptions | undefined) => {
    const attrs: Record<string, (state: St, options: any) => string | undefined> = {
      'data-overflow': (state, opts) => {
        const group = of(state, opts)
        return on(Boolean(group && layoutOf(group).overflow))
      },
    }
    for (const [key, fn] of Object.entries(statusAttrs)) {
      attrs[key] = (state, opts) => fn(of(state, opts))
    }
    return attrs
  }
  const groupState = (group: GroupOptions | undefined) => {
    const overflow = Boolean(group && layoutOf(group).overflow)
    return progress
      ? { status: group ? statusOf(group) : ('indeterminate' as ProgressStatus), overflow }
      : { overflow }
  }

  const rootAttrs = groupAttrs(own)
  const rootState = (_: unknown, opts: GroupOptions) => groupState(opts)

  const group = definePrimitive({
    name,
    options,
    state: (): GroupView => ({ hydrated: false, labels: 0 }),
    client: () => ({ hydrated: true }),
    api: (context): RangeGroupApi => ({
      label() {
        context.set('labels', context.state.labels + 1)
        return () => context.set('labels', context.state.labels - 1)
      },
      registerItem(index) {
        if (process.env.NODE_ENV === 'production') return () => {}
        const { items } = registryOf(context.instance)
        items.set(index, (items.get(index) ?? 0) + 1)
        scheduleWarnings(component, context.instance)
        return () => {
          const count = (items.get(index) ?? 1) - 1
          if (count > 0) items.set(index, count)
          else items.delete(index)
          scheduleWarnings(component, context.instance)
        }
      },
      watchWarnings() {
        if (process.env.NODE_ENV === 'production') return () => {}
        const { instance } = context
        return instance.watch((tracker) => {
          void instance.view(tracker).options.value
          scheduleWarnings(component, instance)
        })
      },
    }),
    slots: (slot) => ({
      root: slot({
        attrs: {
          role: 'group',
          'aria-labelledby': ref('label', undefined, (state) => state.labels > 0),
          ...rootAttrs,
        },
        bind: (_, part) => part.api.watchWarnings(),
        state: rootState,
      }),
      label: slot({
        attrs: rootAttrs,
        bind: (_, part) => part.api.label(),
        state: rootState,
      }),
      value: slot({
        attrs: rootAttrs,
        // It shows the total, so the part renders again when the text it shows changes.
        state: (_, opts) => {
          layoutOf(opts)
          return groupState(opts)
        },
      }),
      track: slot({ attrs: rootAttrs, state: rootState }),
      indicator: slot({
        props: {
          index: opt.number({
            required: true,
            doc: 'The position in `value` of the amount this segment draws.',
          }),
        },
        attrs: {
          style: (_, opts, props) => {
            const entry = indicatorEntry(opts, props.index)
            return entry
              ? styleToString(getRangeGroupIndicatorStyle(name, entry.start, entry.size))
              : undefined
          },
          'data-index': (_, __, props) => String(props.index),
          'data-empty': (_, opts, props) =>
            on(opts.value != null && (indicatorEntry(opts, props.index)?.empty ?? true)),
          ...rootAttrs,
        },
        bind: (_, part) => {
          if (process.env.NODE_ENV === 'production') return undefined
          const check = () => {
            const { value } = part.options as GroupOptions
            const message =
              value == null
                ? null
                : getRangeGroupIndexWarning(component, 'Indicator', part.props.index, value.length)
            if (message) warn(message)
          }
          check()
          return part.watchProps?.(check)
        },
        state: (_, opts, props) => ({
          ...groupState(opts),
          index: props.index,
          empty: opts.value != null && (indicatorEntry(opts, props.index)?.empty ?? true),
        }),
      }),
    }),
  })

  type GroupLink = Linked<typeof group>
  interface ItemView {
    readonly root: GroupLink | undefined
    readonly hydrated: boolean
    readonly labels: number
  }
  const itemOptions = defineOptions({
    index: opt.number(
      progress
        ? { required: true, doc: 'The position in `value` of the amount this progress bar reads.' }
        : { required: true, doc: 'The position in `value` of the amount this meter reads.' },
    ),
    /** The enclosing group's instance, which the item reads when it is made. */
    root: opt.value<AnyInstance | undefined>({ internal: true }),
  })
  const groupOf = (state: ItemView) => state.root?.options as GroupOptions | undefined
  const valuesOf = (state: ItemView, index: number) => {
    const g = groupOf(state)
    return g && itemValues(progress, g, index, getRangeLocale(g.locale, state.hydrated))
  }
  const itemGroupAttrs = groupAttrs((state: ItemView) => groupOf(state))
  const partStatus = (state: ItemView) => {
    const g = groupOf(state)
    return progress ? { status: g ? statusOf(g) : ('indeterminate' as ProgressStatus) } : {}
  }
  const partAttrs = progress
    ? Object.fromEntries(
        Object.entries(statusAttrs).map(([key, fn]) => [
          key,
          (state: ItemView) => fn(groupOf(state)),
        ]),
      )
    : {}

  const item = definePrimitive({
    name: `${name}-item`,
    options: itemOptions,
    state: (opts) => ({
      root: { ...linked<typeof group>(), initial: opts.root } as unknown as ReturnType<
        typeof linked<typeof group>
      >,
      hydrated: false,
      labels: 0,
    }),
    client: () => ({ hydrated: true }),
    api: (context): RangeGroupItemApi => ({
      label() {
        context.set('labels', context.state.labels + 1)
        return () => context.set('labels', context.state.labels - 1)
      },
    }),
    slots: (slot) => ({
      root: slot({
        attrs: {
          role: progress ? 'progressbar' : 'meter',
          'aria-labelledby': ref('label', undefined, (state) => state.labels > 0),
          'aria-valuemin': '0',
          'aria-valuemax': (state) => {
            const g = groupOf(state as unknown as ItemView)
            return g && String(g.max)
          },
          'aria-valuenow': (state, opts) => {
            const values = valuesOf(state as unknown as ItemView, opts.index)
            return values?.clampedValue == null ? undefined : String(values.clampedValue)
          },
          'aria-valuetext': (state, opts) => {
            const view = state as unknown as ItemView
            const values = valuesOf(view, opts.index)
            const g = groupOf(view)
            if (!values || !g) return undefined
            return g.getAriaValueText
              ? g.getAriaValueText(values.formattedValue, values.entry, opts.index)
              : values.defaultText
          },
          'data-index': (_, opts) => String(opts.index),
          ...itemGroupAttrs,
        },
        bind: (_, part) => {
          if (process.env.NODE_ENV === 'production') return undefined
          const root = (part.state as unknown as ItemView).root
          return root && (root.instance.api as RangeGroupApi).registerItem(part.options.index)
        },
        state: (state, opts) => ({
          ...groupState(groupOf(state as unknown as ItemView)),
          index: opts.index,
        }),
      }),
      label: slot({
        attrs: { role: 'presentation', ...partAttrs },
        bind: (_, part) => part.api.label(),
        state: (state) => partStatus(state as unknown as ItemView),
      }),
      value: slot({
        attrs: { 'aria-hidden': 'true', ...partAttrs },
        // It formats the value, so the part renders again when the text it shows changes.
        state: (state, opts) => {
          valuesOf(state as unknown as ItemView, opts.index)
          return partStatus(state as unknown as ItemView)
        },
      }),
    }),
  })

  return {
    group,
    item,
    /** What the group's Value renders (`children(formattedValue, value)` when given). */
    valueChildren: <T>(
      opts: object,
      locale: Intl.LocalesArgument | undefined,
      children?: ((formattedValue: any, value: any) => T) | null,
    ) => groupValueChildren(progress, opts as GroupOptions, locale, children),
    /** What an Item's Value renders: `item` is the Item's instance. */
    itemValueChildren: <T>(
      itemInstance: AnyInstance,
      locale: Intl.LocalesArgument | undefined,
      children?: ((formattedValue: any, value: any) => T) | null,
    ) => {
      const view = itemInstance.state as unknown as ItemView
      const g = groupOf(view)
      return g
        ? itemValueChildren(
            progress,
            g,
            (itemInstance.options as { index: number }).index,
            locale,
            children,
          )
        : null
    },
  }
}

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const rangeGroupTags = {
  root: 'div',
  label: 'span',
  value: 'span',
  track: 'div',
  indicator: 'div',
} as const

export const rangeGroupItemTags = { root: 'div', label: 'span', value: 'span' } as const

const GROUP_INTERNAL = ['data-overflow']
const PROGRESS_INTERNAL = ['data-progressing', 'data-complete', 'data-indeterminate']

/** The docs data of a group (`scripts/ui/docs/primitive.ts`). */
export function rangeGroupDocs(
  name: 'meter-group' | 'progress-group',
  progress: boolean,
  item: object,
) {
  const component = progress ? 'ProgressGroup' : 'MeterGroup'
  const single = progress ? 'progress bar' : 'meter'
  const status = progress ? PROGRESS_INTERNAL : []
  const internal = [...GROUP_INTERNAL, ...status]
  const valueChildren = progress
    ? '((formattedValue: string | null, value: number | null) => React.ReactNode) | null'
    : '((formattedValue: string, value: number) => React.ReactNode) | null'
  const children = { type: valueChildren, default: null, required: false, description: '' }
  const progressAttributes = {
    'data-complete': 'Present when the progress has completed.',
    'data-indeterminate': 'Present when the progress is in indeterminate state.',
    'data-progressing': 'Present while the progress is progressing.',
  }
  const itemPart = (slot: string, extra: object) => ({ slot, primitive: item, ...extra })
  return {
    component,
    source: `packages/ui-dom/src/${name}.ts`,
    parts: {
      Indicator: {
        slot: 'indicator',
        export: `${component}Indicator`,
        description: progress
          ? 'Draws the segment of one value along the track; no size while indeterminate.\nRenders a `<div>` element.'
          : 'Draws the segment of one value along the track.\nRenders a `<div>` element.',
        attributes: {},
        internal: [...internal, 'data-index', 'data-empty'],
      },
      Item: itemPart('root', {
        export: `${component}Item`,
        description: `The ${single} of one value, named by its item label: the group's legend entry.\nRenders a \`<div>\` element.`,
        options: true,
        attributes: {},
        internal: [...internal, 'data-index'],
        props: {
          'aria-valuetext': {
            type: 'string',
            default: null,
            required: false,
            description:
              "A string value that provides a user-friendly name for `aria-valuenow`, the current value of\nthis item. Wins over the root's `getAriaValueText`.",
          },
        },
      }),
      ItemLabel: itemPart('label', {
        export: `${component}ItemLabel`,
        description: `An accessible label for the ${single}.\nRenders a \`<span>\` element.`,
        attributes: progress ? progressAttributes : {},
        accepted: ['id'],
      }),
      ItemValue: itemPart('value', {
        export: `${component}ItemValue`,
        description: 'A text element displaying the current value.\nRenders a `<span>` element.',
        attributes: progress ? progressAttributes : {},
        props: { children },
      }),
      Label: {
        slot: 'label',
        export: `${component}Label`,
        description: 'An accessible label for the group.\nRenders a `<span>` element.',
        attributes: {},
        internal,
        accepted: ['id'],
      },
      Root: {
        slot: 'root',
        export: `${component}Root`,
        description: progress
          ? 'Groups the progress bars of the parts of one task, named by its label.\nRenders a `<div>` element.'
          : 'Groups the meters of several values that share one capacity, named by its label.\nRenders a `<div>` element.',
        options: true,
        attributes: {},
        internal,
        props: {
          value: { type: progress ? 'readonly number[] | null' : 'readonly number[]' },
          format: { type: 'Intl.NumberFormatOptions' },
          locale: { type: 'Intl.LocalesArgument' },
          getAriaValueText: { type: `${component}GetAriaValueText` },
        },
      },
      Track: {
        slot: 'track',
        export: `${component}Track`,
        description:
          'Contains the indicators and represents the whole capacity.\nRenders a `<div>` element.',
        attributes: {},
        internal,
      },
      Value: {
        slot: 'value',
        export: `${component}Value`,
        description:
          'A text element displaying the total of the values.\nRenders a `<span>` element.',
        attributes: {},
        internal,
        props: { children },
      },
    },
  }
}
