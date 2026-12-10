import { getCompositeDisabledIndices, isCompositeItemSkipped } from '@hamur/ui-core'
import type {
  CompositeChangeEventDetails,
  CompositeMapEntry,
  CompositeOrientation,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Keyed, ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import type { ModifierKey } from './popups/compositeRoot'
import { checkCompositeItemSizes, getCompositeGrid } from './popups/gridNavigation'
import type { CompositeGridItemSize, CompositeGridNavigator } from './popups/gridNavigation'
import { rovingFocusRoot, rovingFocusSlots } from './roving-focus'
import type { RovingFocusRootApi, RovingFocusSlotsApi } from './roving-focus'
import type { PartTree } from '@hamur/ui-core/primitive/index'
const compositeOptions = /* @__PURE__ */ defineOptions({
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical', 'both'], {
    default: 'both' as CompositeOrientation,
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: true }),
  onLoop:
    /* @__PURE__ */ opt.callback<
      (event: KeyboardEvent, prevIndex: number, nextIndex: number) => number
    >(),
  enableHomeAndEndKeys: /* @__PURE__ */ opt.boolean({
    default: false,
  }),
  cols: /* @__PURE__ */ opt.value<number | undefined>(),
  itemSizes: /* @__PURE__ */ opt.value<CompositeGridItemSize[] | undefined>(),
  dense: /* @__PURE__ */ opt.boolean({ default: false }),
  highlightedIndex: /* @__PURE__ */ opt.value<number | undefined>(),
  defaultHighlightedIndex: /* @__PURE__ */ opt.number({
    default: 0,
  }),
  onHighlightedIndexChange:
    /* @__PURE__ */ opt.callback<
      (index: number, eventDetails: CompositeChangeEventDetails) => void
    >(),
  disabledIndices: /* @__PURE__ */ opt.value<number[] | undefined>(),
  typeahead: /* @__PURE__ */ opt.boolean({ default: false }),
  stopEventPropagation: /* @__PURE__ */ opt.boolean({
    default: true,
  }),
  modifierKeys: /* @__PURE__ */ opt.value<ModifierKey[] | undefined>(),
  onMapChange: /* @__PURE__ */ opt.callback<(map: Map<Element, CompositeMapEntry<any>>) => void>(),
})

type CompositeOptions = ResolvedOptions<typeof compositeOptions>

const compositeState = () => ({
  /** The skipped items' indices, from the last map. */
  derivedDisabledIndices: [] as number[],
  /** Whether a map of the items has been applied: until then an item guesses its index. */
  mapped: false,
})

type View = StateView<ReturnType<typeof compositeState>> & {
  readonly tabStop: Keyed<unknown>
}

export interface CompositeItemPartProps {
  key: unknown
  disabled: boolean
  focusableWhenDisabled: boolean
  index: number | undefined
  label: string | undefined
  metadata: unknown
  guess: number | undefined
}

export interface CompositeApi extends RovingFocusRootApi, RovingFocusSlotsApi {
  /** A new map of the items, before the group corrects its tab stop for it. */
  mapChanged(map: ReadonlyMap<Element, CompositeMapEntry<any>>): void
}

const grids: { key: unknown[]; grid: CompositeGridNavigator | undefined }[] = []

/** The grid navigator of `cols`, `itemSizes` and `dense`, made once per set of them. */
function gridOf(options: CompositeOptions) {
  const key = [options.cols, options.itemSizes, options.dense]
  const found = grids.find((entry) => entry.key.every((value, at) => Object.is(value, key[at])))
  if (found) return found.grid
  const grid = getCompositeGrid({
    cols: options.cols,
    itemSizes: options.itemSizes,
    dense: options.dense,
  })
  grids.unshift({ key, grid })
  grids.length = Math.min(grids.length, 16)
  return grid
}

const sameIndices = (a: number[], b: number[]) =>
  a.length === b.length && a.every((index, at) => b[at] === index)

const guesses = new WeakMap<AnyInstance, Map<unknown, number>>()

/**
 * An item's index from the order its renderer first renders it in, until the first map applies:
 * so the server and the first client render put the tab stop on the item at the default index.
 */
export function guessCompositeIndex(instance: AnyInstance, key: unknown) {
  if ((instance.state as { mapped?: boolean }).mapped) return undefined
  let order = guesses.get(instance)
  if (!order) guesses.set(instance, (order = new Map()))
  if (!order.has(key)) order.set(key, order.size)
  return order.get(key)
}

/** The item's own props with their defaults: `part.props` in `on` and `bind` are as rendered. */
const itemOf = (props: Partial<CompositeItemPartProps>) => ({
  disabled: props.disabled ?? false,
  focusableWhenDisabled: props.focusableWhenDisabled ?? true,
  metadata: props.metadata,
})

const on = (value: boolean) => (value ? '' : undefined)

function itemTabIndex(state: View, options: CompositeOptions, props: CompositeItemPartProps) {
  if (isCompositeItemSkipped(props)) return '-1'
  if (state.mapped) return state.tabStop.is(props.key) ? '0' : '-1'
  const index = props.index ?? props.guess
  const highlighted = options.highlightedIndex ?? options.defaultHighlightedIndex
  return index === highlighted ? '0' : '-1'
}

/**
 * Composite as a primitive (01 · The primitive): a roving focus group (`rovingFocusRoot`) whose
 * items are the keyed `item` slot (`rovingFocusSlots`), with the grid, typeahead, `onLoop` and the
 * modifier keys of the engine. The Root publishes each map through `onMapChange` first and derives
 * the skipped indices from it; an item holds the tab stop the engine gives it, and until the first
 * map it guesses its index from its render order (`guessCompositeIndex`).
 */
export const compositePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'composite',
  options: compositeOptions,
  uses: [
    /* @__PURE__ */ rovingFocusRoot({
      params: (state: View, options: CompositeOptions, instance: AnyInstance) => ({
        orientation: options.orientation,
        grid: gridOf(options),
        loopFocus: options.loopFocus,
        onLoop: options.onLoop,
        enableHomeAndEndKeys: options.enableHomeAndEndKeys,
        highlightedIndex: options.highlightedIndex,
        defaultHighlightedIndex: options.defaultHighlightedIndex,
        onHighlightedIndexChange: options.onHighlightedIndexChange,
        disabledIndices: options.disabledIndices ?? state.derivedDisabledIndices,
        typeahead: options.typeahead,
        followStartingTabStop: true,
        keepCaretOnPress: true,
        stopEventPropagation: options.stopEventPropagation,
        modifierKeys: options.modifierKeys,
        onMapChange: (map) => (instance.api as CompositeApi).mapChanged(map as never),
        batchMapChanges: true,
      }),
    }),
    /* @__PURE__ */ rovingFocusSlots({
      slots: ['item'],
      metadata: (_: View, __: CompositeOptions, props: CompositeItemPartProps) => itemOf(props),
      label: (_: View, __: CompositeOptions, props: CompositeItemPartProps) => props.label,
      index: (_: View, __: CompositeOptions, props: CompositeItemPartProps) => props.index,
    }),
  ],
  state: compositeState,
  api: (context): Pick<CompositeApi, 'mapChanged'> => ({
    mapChanged(map) {
      const options = context.options as CompositeOptions
      options.onMapChange?.(map as Map<Element, CompositeMapEntry<any>>)
      if (gridOf(options)) checkCompositeItemSizes(options.itemSizes, map.size)
      const next = getCompositeDisabledIndices(map.values())
      if (!sameIndices(next, context.state.derivedDisabledIndices)) {
        context.set('derivedDisabledIndices', next)
      }
      if (!context.state.mapped && map.size > 0) {
        context.set('mapped', true)
        guesses.delete(context.instance)
      }
    },
  }),
  slots: (slot) => ({
    root: slot({
      attrs: { 'data-orientation': (_, options) => options.orientation },
      state: (_, options) => ({ orientation: options.orientation }),
    }),
    item: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        /** The app's `tabIndex`, which the roving one replaces. */
        tabIndex: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
        }),
        index: /* @__PURE__ */ opt.value<number | undefined>(),
        label: /* @__PURE__ */ opt.string(),
        metadata: /* @__PURE__ */ opt.value<unknown>(),
        /** The render-order index of `guessCompositeIndex`. */
        guess: /* @__PURE__ */ opt.value<number | undefined>({ internal: true }),
      },
      attrs: {
        tabindex: (state, options, props: CompositeItemPartProps) =>
          itemTabIndex(state as View, options as CompositeOptions, props),
        'aria-disabled': (_, __, props: CompositeItemPartProps) =>
          props.disabled ? 'true' : undefined,
        'data-disabled': (_, __, props: CompositeItemPartProps) => on(props.disabled),
        'data-focusable': (_, __, props: CompositeItemPartProps) => on(props.focusableWhenDisabled),
        'data-orientation': (_, options) => options.orientation,
      },
      on: {
        // Focus that enters a descendant (an inner Root's item, a field) moves the tab stop here.
        focusin: (event, part) => {
          if (event.target !== part.el) {
            ;(part.api as CompositeApi).roving.onItemFocus(part.el, event)
          }
        },
        mousedown: (event, part) => {
          if (isCompositeItemSkipped(itemOf(part.props as CompositeItemPartProps)))
            event.preventDefault()
        },
      },
      state: (_, options, props: CompositeItemPartProps) => ({
        disabled: props.disabled,
        focusable: props.focusableWhenDisabled,
        orientation: options.orientation,
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const compositeTags = { root: 'div', item: 'div' } as const

export const compositeTree: PartTree = {
  component: 'Composite',
  root: {
    part: 'Root',
    bind: { cols: { when: 'grid', value: 2 } },
    options: true,
    children: [
      { part: 'Item', children: ['One'] },
      { part: 'Item', children: ['Two'] },
      {
        part: 'Item',
        props: { disabled: true },
        bind: { focusableWhenDisabled: { when: 'skipped', value: false, otherwise: true } },
        children: ['Three'],
      },
    ],
  },
}
