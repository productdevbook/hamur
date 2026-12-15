import { BROWSER } from 'esm-env'
import { flushSync, getContext, setContext, untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import { flattenLeafItems, isGroupedItems } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom'
import {
  ComboboxFieldLink,
  comboboxKind,
  isComboboxValueSelected,
} from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxKind } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { markInitialLiveRegionText } from '@hamur/ui-dom/popups/filterDropdown'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
  useLabelableId,
} from '../internals/internals.svelte'
import {
  provideOptionItem,
  requireOptionItem,
  requireRoot,
  useExit,
  useOptionGroup,
  useOptionGroupLabel,
  useOptionIndicator,
} from '../internals/options.svelte'
import type { Hooked } from '../internals/options.svelte'
import { within } from '../internals/primitive-popup.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>

const NAME = 'combobox'
const rowKey = Symbol('ComboboxRow')
const chipKey = Symbol('ComboboxChip')
const groupItemsKey = Symbol('ComboboxGroupItems')
const renderKey = Symbol('ComboboxRender')

class RenderState {
  rendering = false
  version = $state(0)
  count = 0
}
const liveKey = createAttachmentKey()

const filteredOf = (state: Props) => state.filteredItems as readonly any[]
const flatOf = (state: Props) => state.flatFilteredValues as readonly any[]
const hasItemsOf = (_: Props, options: Props) => options.items !== undefined

/**
 * The root's `id` (the Field's control id, generated when the author gives none) and `name`, and
 * the renderer's `rendering` flag: the runtime holds the effects of a change the root writes until
 * the root has rendered (`commit`), as upstream's layout effects run after the render.
 */
export function useRootOptions(options: () => Props, uid: string) {
  useIdScope(uid)
  const field = useFieldContext()
  const generated = useLabelableId({ id: () => options().id })
  const rendering = useRootRendering()
  return () => ({
    id: generated.value,
    name: field.name ?? options().name,
    renderer: { rendering: rendering() },
  })
}

/**
 * The renderer's `rendering` flag (`useRootCommit` clears it): each read of the root's options
 * starts a render and returns the flag's getter.
 */
export function useRootRendering() {
  const render = new RenderState()
  setContext(renderKey, render)
  const read = () => render.rendering
  return () => {
    if (BROWSER) {
      render.rendering = true
      render.version = ++render.count
    }
    return read
  }
}

/**
 * The runtime's commit after each render of the root (`useRootOptions`' `rendering` flag), and,
 * while a controlled popup is open, a render flushed after each press or key.
 */
export function useRootCommit(instance: AnyInstance) {
  const api = instance.api as unknown as ComboboxRuntime
  const render = getContext<RenderState>(renderKey)
  $effect(() => {
    void render.version
    render.rendering = false
    api.commit()
  })
  const open = useSelect(instance, (state, current) => state.open && current.open !== undefined)
  $effect(() => {
    if (!open.value) return undefined
    const end = () => render.rendering && ((render.version = ++render.count), flushSync())
    const begin = () => ((render.rendering = true), queueMicrotask(end))
    const listen = (method: 'addEventListener' | 'removeEventListener') => {
      for (const type of ['click', 'keydown'])
        (document[method](type, begin, true), document[method](type, end))
    }
    listen('addEventListener')
    return () => listen('removeEventListener')
  })
}

/**
 * The root's side of its Field (`ComboboxFieldLink`: the input is the control, or the trigger when
 * the input is in the popup) and the Virtualizer host its list shares.
 */
export function useRootLink(kind: ComboboxKind, instance: AnyInstance, options: () => Props) {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const api = instance.api as unknown as ComboboxRuntime
  const link = new ComboboxFieldLink(instance, kind)
  const id = useSelect(instance, (_, current) => current.id as string)
  const fieldValue = useSelect(instance, (state, current) =>
    kind.selectionMode(current) === 'none'
      ? kind.input(state, current)
      : kind.selected(state, current),
  )
  const filtered = useSelect(instance, filteredOf)
  const scope = {
    get controlId() {
      return labelable.controlId
    },
    get labelId() {
      return labelable.labelId
    },
    registerControlId: labelable.provided ? labelable.registerControlId : undefined,
    resetControlId: labelable.resetControlId,
    getDescriptionProps: labelable.getDescriptionProps,
  }
  const input = $derived({
    id: id.value,
    field,
    form,
    labelable: scope,
    scope: undefined,
    disabled: options().disabled,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input) as never)
  else {
    $effect.pre(() => link.write(input as never))
    useRootCommit(instance)
    $effect(() => {
      void [fieldValue.value, options().disabled]
      link.sync(input as never)
    })
  }

  const state = $derived.by(() => {
    const items = filtered.value
    const grouped = isGroupedItems(items)
    return {
      collection: grouped ? flattenLeafItems<any>(items as any) : items,
      groups: grouped ? (items as any[]) : null,
      activeItem: null,
      columns: null,
    }
  })
  provideVirtualizerHost(
    createVirtualizerHost({
      componentName: 'Combobox',
      itemAria: 'set',
      registry: api.virtualizer,
      getItemKey: (item: unknown, index: number) => getVirtualizerValueKey(item, index),
    }),
    () => state,
  )
}

export const useComboboxRootOptions = useRootOptions

export const useComboboxRoot = (instance: AnyInstance, _uid: string, options: () => Props) =>
  useRootLink(comboboxKind, instance, options)

/** An item reads its virtualizer row and the row it is in, and shares its value with its indicator. */
export function useComboboxItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot(NAME)
  const row = useVirtualizerItem()
  const isRow = getContext<boolean | undefined>(rowKey) ?? false
  provideOptionItem(() => slotProps().value ?? null)
  return {
    slot: () => ({
      ...slotProps(),
      key: uid,
      index: (rest().index as number | undefined) ?? row?.current.index,
      isRow,
    }),
    rest: () => {
      const { index: _index, ...other } = rest()
      return { ...row?.current.elementProps, ...other }
    },
  }
}

export const useComboboxItemIndicator = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useOptionIndicator(NAME, isComboboxValueSelected, slotProps, rest, uid)

/** A group shares its `items` with the `Collection` inside it, and its label's id with its label. */
export function useComboboxGroup(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const group = useOptionGroup(NAME, slotProps, () => {
    const { items: _items, ...other } = rest()
    return other
  })
  setContext(groupItemsKey, {
    get items() {
      return rest().items as readonly any[] | undefined
    },
  })
  return { slot: () => ({ ...group.slot(), key: uid }), rest: group.rest }
}

export function useComboboxGroupLabel(
  _slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const label = useOptionGroupLabel(NAME, rest, uid)
  return { slot: () => ({ key: uid }), rest: label.rest }
}

export function useComboboxRow(_slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot(NAME)
  setContext(rowKey, true)
  return { slot: () => ({ key: uid }), rest }
}

export function useComboboxChip(_slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot(NAME)
  setContext(chipKey, true)
  return { slot: () => ({ key: uid }), rest }
}

export function useComboboxChipRemove(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot(NAME)
  useComboboxChipContext()
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

/** The clear button stays mounted through its exit, after it stops being visible. */
export function useComboboxClear(slotProps: () => Props, rest: () => Props): Hooked {
  const visible = useSelect(requireRoot(NAME), (state) => Boolean(state.clearVisible))
  return useExit(() => visible.value, slotProps, rest)
}

/** A live region announces the text that appears after it mounts, not the text it starts with. */
export function liveRegion(rest: () => Props): () => Props {
  const attach = (node: Element) => markInitialLiveRegionText(node as HTMLElement)
  return () => ({ ...rest(), [liveKey]: attach })
}

export function useComboboxStatus(_slotProps: () => Props, rest: () => Props): Hooked {
  requireRoot(NAME)
  return { slot: () => ({}), rest: liveRegion(rest) }
}

/** The empty message renders its children only while the filtered list is empty. */
export function useComboboxEmpty(_slotProps: () => Props, rest: () => Props): Hooked {
  const empty = useSelect(requireRoot(NAME), (state) => Boolean(state.empty))
  return {
    slot: () => ({}),
    rest: liveRegion(() => {
      const own = rest()
      return empty.value ? own : { ...own, children: undefined }
    }),
  }
}

// Contexts

const missing = (name: string, inside: string) =>
  new Error(`Base UI: ${name} is missing. ${inside}`)

export interface ComboboxDerivedItems {
  hasItems: boolean
  filteredItems: any[]
  flatFilteredValues: any[]
}

/** The filtered items of the enclosing root. */
export function useComboboxDerivedItemsContext(): { readonly value: ComboboxDerivedItems } {
  const instance = useInstance(NAME)
  if (!instance) {
    throw missing('ComboboxItemsContext', 'Combobox parts must be placed within <Combobox.Root>.')
  }
  const filteredItems = useSelect(instance, filteredOf)
  const flatFilteredValues = useSelect(instance, flatOf)
  const hasItems = useSelect(instance, hasItemsOf)
  return {
    get value() {
      return {
        hasItems: hasItems.value,
        filteredItems: filteredItems.value as any[],
        flatFilteredValues: flatFilteredValues.value as any[],
      }
    },
  }
}

/** The items of the group around a `Collection`, if any. */
export const useGroupItems = () =>
  getContext<{ readonly items: readonly any[] | undefined } | undefined>(groupItemsKey) ?? null

export interface ComboboxItemContext {
  readonly value: unknown
  readonly selected: boolean
}

export function useComboboxItemContext(): ComboboxItemContext {
  const item = requireOptionItem(NAME)
  const instance = requireRoot(NAME)
  const selected = useSelect(instance, (state, options) =>
    isComboboxValueSelected(state, options, item.value),
  )
  return {
    get value() {
      return item.value
    },
    get selected() {
      return selected.value
    },
  }
}

export function useComboboxGroupContext() {
  const group = useGroupItems()
  if (!group) {
    throw missing(
      'ComboboxGroupContext',
      'ComboboxGroup parts must be placed within <Combobox.Group>.',
    )
  }
  return group
}

export function useComboboxChipContext() {
  const context = getContext<true | undefined>(chipKey)
  if (context === undefined) {
    throw missing(
      'ComboboxChipContext',
      'ComboboxChip parts must be placed within <Combobox.Chip>.',
    )
  }
  return context
}

/** The positioner as the parts inside it read it. */
export function useComboboxPositionerContext(optional?: false): { readonly side: string }
export function useComboboxPositionerContext(optional: true): { readonly side: string } | undefined
export function useComboboxPositionerContext(optional?: boolean) {
  const inside = getContext(within(NAME)) === 'positioner'
  if (!inside) {
    if (optional) return undefined
    throw new Error(
      'Base UI: <Combobox.Popup> and <Combobox.Arrow> must be used within the <Combobox.Positioner> component',
    )
  }
  const side = useSelect(requireRoot(NAME), (state) => state.side as string)
  return {
    get side() {
      return side.value
    },
  }
}

/** Whether the popup is kept mounted, for the parts inside the portal. */
export function useComboboxPortalContext(): { readonly value: boolean } {
  if (getContext(within(NAME)) == null) throw new Error('Base UI: <Combobox.Portal> is missing.')
  const mounted = useSelect(requireRoot(NAME), (state) => Boolean(state.forceMounted))
  return {
    get value() {
      return mounted.value
    },
  }
}
