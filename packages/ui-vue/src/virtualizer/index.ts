import {
  Fragment,
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  onMounted,
  onUpdated,
  provide,
} from 'vue'
import type { PropType, VNode, VNodeChild } from 'vue'
import type {
  VirtualizerActiveItem,
  VirtualizerAlign,
  VirtualizerItemMetrics,
  VirtualizerScrollToIndexOptions,
  VirtualizerSnapshot,
  VirtualizerState,
} from '@hamur/ui-core'
import { getVirtualizerHeaderProps } from '@hamur/ui-dom'
import type {
  VirtualizerItemChannel,
  VirtualizerItemProps as DomVirtualizerItemProps,
  VirtualizerRow,
} from '@hamur/ui-dom'
import {
  getVirtualizerPartLayout,
  getVirtualizerPartLayoutStyles,
  getVirtualizerPartView,
  virtualizerTags,
} from '@hamur/ui-dom/virtualizer'
import type { VirtualizerApi, VirtualizerOptions, VirtualizerView } from '@hamur/ui-dom/virtualizer'
import { useBaseUiId } from '../internals'
import { useDirection } from '../direction-provider'
import { createParts, useSelect } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'
import { VirtualizerHostKey, VirtualizerItemKey, onElementChange } from './host'
import type { ElementRef } from './host'
import { virtualizerPrimitive } from './primitive'

export type {
  VirtualizerActiveItem,
  VirtualizerScrollToIndexOptions,
  VirtualizerSnapshot,
  VirtualizerState,
}

export interface VirtualizerGroup<Item = unknown> {
  items: readonly Item[]
}

export interface VirtualizerActions {
  /** Scrolls the item at `index` into view, mounted or not. */
  scrollToIndex(index: number, options?: VirtualizerScrollToIndexOptions): void
  /** The offset and size of the item at `index`, measured or estimated; `null` out of range. */
  getItemMetrics(index: number): VirtualizerItemMetrics | null
  /** The index of the item at an offset from the start of the list; `null` when empty. */
  getIndexAtOffset(offset: number): number | null
  /** Drops the measured sizes and measures the rendered rows again, keeping the first visible row. */
  remeasure(): void
  /** The scroll offset and the measured size of each key, for `initialSnapshot`. */
  getSnapshot(): VirtualizerSnapshot
}

export interface VirtualizerItemProps extends Omit<DomVirtualizerItemProps, 'ref'> {
  ref?: ElementRef | undefined
}

export type VirtualizerHeaderProps = Omit<ReturnType<typeof getVirtualizerHeaderProps>, 'ref'> & {
  ref?: ElementRef | undefined
}

export type VirtualizerActiveIndex =
  | number
  | {
      index: number
      scroll?: boolean | undefined
      align?: VirtualizerAlign | undefined
      paddingStart?: number | undefined
      paddingEnd?: number | undefined
    }

const templatePropsCache = new WeakMap<DomVirtualizerItemProps, VirtualizerItemProps>()

function toTemplateProps(props: DomVirtualizerItemProps): VirtualizerItemProps {
  // Vue writes a spread empty style object as `style=""`, where React writes no attribute.
  const bare = Object.keys(props.style).length === 0
  if (!props.ref && !bare) {
    return props
  }
  let out = templatePropsCache.get(props)
  if (!out) {
    out = props.ref ? { ...props, ref: onElementChange(props.ref) } : { ...props, ref: undefined }
    for (const key of ['columnStart', 'columnEnd'] as const) {
      if (props[key] != null) {
        Object.defineProperty(out, key, { value: props[key], enumerable: false })
      }
    }
    if (bare) {
      Object.defineProperty(out, 'style', { value: props.style, enumerable: false })
    }
    templatePropsCache.set(props, out)
  }
  return out
}

const VirtualizerItemScope = /* @__PURE__ */ defineComponent({
  name: 'VirtualizerItemScope',
  props: {
    channel: { type: Object as PropType<VirtualizerItemChannel>, required: true },
    content: { type: Function as PropType<() => VNodeChild>, required: true },
  },
  setup(props) {
    provide(VirtualizerItemKey, {
      get channel() {
        return props.channel
      },
    })
    return () => props.content() as VNode
  },
})

const selectVersion = (state: VirtualizerView) => state.version

interface VirtualizerSlots {
  /** Renders the row of an item. Bind `props` onto the row when it is a `<tr>`. */
  default: (scope: { item: any; index: number; props: VirtualizerItemProps }) => any
  /** Renders the header of a group. Bind `props` onto it: its `id` names the group. */
  groupHeader?: (scope: {
    group: VirtualizerGroup<any>
    groupIndex: number
    props: VirtualizerHeaderProps
  }) => any
  /** Content after the last row, such as a loading indicator. */
  trailing?: () => any
}

type Slot = ((scope?: any) => VNodeChild) | undefined

/**
 * The Root draws the controller's rows, groups and trailing content as its children, with the table
 * layout's padding rows around it; the controller reads the props after every commit. A table
 * layout renders a `<tbody>` unless the author gives a `render`. The Item scope of each row
 * (`VirtualizerItemKey`) is the channel the host's Items read.
 */
const virtualizerRoot: RootCapability<{}, VirtualizerSlots> = {
  props: {},
  late: 'mounted',
  before() {
    const context = inject(VirtualizerHostKey, null)
    const direction = useDirection()
    return () => ({
      host: context?.host ?? null,
      hostState: context ? context.state : null,
      direction: direction.value,
    })
  },
  setup(instance, _props, _attrs, expose) {
    const slots = getCurrentInstance()!.slots as Record<string, Slot>
    const id = useBaseUiId()
    const version = useSelect(instance, selectVersion)
    const api = () => instance.api as unknown as VirtualizerApi
    const options = () => instance.options as VirtualizerOptions
    const state = () => instance.state as VirtualizerView
    let root: Element | undefined
    expose({
      scrollToIndex: (index: number, scrollOptions?: VirtualizerScrollToIndexOptions) =>
        api().controller.actions.scrollToIndex(index, scrollOptions),
      getItemMetrics: (index: number) => api().controller.actions.getItemMetrics(index),
      getIndexAtOffset: (offset: number) => api().controller.actions.getIndexAtOffset(offset),
      remeasure: () => api().controller.actions.remeasure(),
      getSnapshot: () => api().controller.actions.getSnapshot(),
      get $el() {
        return root ?? null
      },
    } satisfies VirtualizerActions & { $el: Element | null })
    const afterRender = () => api().afterRender()
    onMounted(afterRender)
    onUpdated(afterRender)

    const padded = () =>
      getVirtualizerPartLayout(options()) === 'table' &&
      getVirtualizerPartView(state(), options()).snapshot.enabled
    const padding = (key: 'before' | 'after') =>
      padded() ? [h('tbody', [h(parts.Padding, { partKey: key })])] : []

    return {
      attrs(rest) {
        void version.value
        return rest
      },
      props: (slotProps) =>
        getVirtualizerPartLayout(options()) === 'table' && slotProps.render == null
          ? { ...slotProps, render: (element: Record<string, unknown>) => h('tbody', element) }
          : slotProps,
      element: (element) => void (root = element),
      start: () => padding('before'),
      after: () => padding('after'),
      wrap: (template) => () => {
        const current = options()
        const { controller, snapshot, collection, groups } = getVirtualizerPartView(
          state(),
          current,
        )
        const table = getVirtualizerPartLayout(current) === 'table'
        const count = collection.length
        const renderTemplate = template as unknown as Slot

        const renderItem = (index: number, row: VirtualizerRow) => {
          const channel = controller.getItemChannel(index, row.retained)
          return h(VirtualizerItemScope, {
            key: table ? row.key : index,
            channel,
            content: () =>
              renderTemplate?.({
                item: collection[index],
                index,
                props: toTemplateProps(channel.props),
              }),
          })
        }

        const renderRow = (row: VirtualizerRow) => {
          if (row.items.some((index) => index >= count)) {
            return null
          }
          if (table) {
            return renderItem(row.items[0], row)
          }
          return h(
            parts.Row,
            { key: row.key, partKey: row.key, row, measured: snapshot.enabled } as never,
            () => row.items.map((index) => renderItem(index, row)),
          )
        }

        const content = snapshot.sections.map((section) => {
          if (section.group === -1 || !groups) {
            return h(Fragment, { key: section.key }, section.rows.map(renderRow))
          }
          const headerId = id.value ? `${id.value}-group-${section.group}` : undefined
          const header =
            slots.groupHeader && headerId
              ? slots.groupHeader({
                  group: groups[section.group],
                  groupIndex: section.group,
                  props: getVirtualizerHeaderProps({
                    id: headerId,
                    hidden: section.header === 'hidden',
                    ref:
                      snapshot.enabled && section.header === 'shown' && section.headerKey
                        ? onElementChange(controller.measureRef(section.headerKey))
                        : undefined,
                  }),
                })
              : null
          return h(
            parts.Group,
            {
              key: section.key,
              partKey: section.key,
              labelledBy: header != null ? headerId : undefined,
            } as never,
            () => [header, ...section.rows.map(renderRow)],
          )
        })

        const trailingContent =
          slots.trailing && snapshot.showTrailing
            ? table
              ? slots.trailing()
              : h(parts.Trailing, { key: 'trailing', measured: snapshot.enabled } as never, () =>
                  slots.trailing!(),
                )
            : null

        if (table) {
          return [...content, trailingContent] as VNode[]
        }
        const styles = getVirtualizerPartLayoutStyles(state(), current)
        return [
          styles.spacer ? h(parts.Spacer, null) : null,
          styles.window
            ? h(parts.Window, null, () => [...content, trailingContent])
            : h(Fragment, [...content, trailingContent]),
        ] as VNode[]
      },
    }
  },
}

const rowLife: PartLife = () => undefined
rowLife.props = {
  row: { type: Object as PropType<VirtualizerRow>, default: undefined },
  measured: Boolean,
}
const groupLife: PartLife = () => undefined
groupLife.props = { labelledBy: { type: String, default: undefined } }
const trailingLife: PartLife = () => undefined
trailingLife.props = { measured: Boolean }

const parts = createParts(virtualizerPrimitive, virtualizerTags, virtualizerRoot, {
  row: rowLife,
  group: groupLife,
  trailing: trailingLife,
})

/**
 * Renders only the rows of a long collection that are near the scroll position, keeping the
 * focused, active and kept rows mounted. Inside Listbox, Combobox, Autocomplete, Select, Tree,
 * Tree Select, Cascader, Grid List or DataTable it windows that component's items.
 * Renders a `<div>` element (a `<tbody>` in the table layout).
 *
 * Not in upstream's release (mui/base-ui#5466).
 */
export const Virtualizer: Parts<
  typeof virtualizerPrimitive,
  typeof virtualizerTags,
  {},
  {},
  VirtualizerSlots
>['Root'] = parts.Root

export const VirtualizerDataAttributes = {
  /** Present when the collection has no items. */
  empty: 'data-empty',
  /** Indicates the scroll axis. */
  orientation: 'data-orientation',
} as const

export const VirtualizerCssVars = {
  /** The size of every row along the scroll axis, in pixels. */
  totalSize: '--total-size',
  /** The width of every column, in pixels, with column windowing. */
  totalColumnSize: '--total-column-size',
  /** Set on a row's `props.style`: the start offset of its first rendered column, in pixels. */
  columnOffset: '--column-offset',
} as const
