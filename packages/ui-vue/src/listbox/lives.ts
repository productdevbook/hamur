import { createTextVNode, inject, provide, shallowRef, useId, watch } from 'vue'
import type { InjectionKey, VNode } from 'vue'
import { useBaseUiId } from '../internals'
import type { PartLife } from '../primitive'
import { useMountTransition } from '../valuePopup'
import { renderSlotBoundary } from '../useRender'
import { useVirtualizerItem } from '../virtualizer/host'

type Props = Record<string, unknown>

/** `props` reading `overrides` first: the values a part's life gives its slot. */
export function withProps(props: Props, overrides: Record<string, () => unknown>): Props {
  return new Proxy(props, {
    get: (target, name, receiver) =>
      typeof name === 'string' && name in overrides
        ? overrides[name]()
        : Reflect.get(target, name, receiver),
  })
}

/** `attrs` with the `id` a part generates, which an author's `id` replaces. */
export function withId(attrs: Props, id: () => string | undefined): Props {
  return new Proxy(attrs, {
    get: (target, name, receiver) => (name === 'id' ? id() : Reflect.get(target, name, receiver)),
    has: (target, name) => name === 'id' || Reflect.has(target, name),
    ownKeys: (target) => [...new Set([...Reflect.ownKeys(target), 'id'])],
    getOwnPropertyDescriptor: (target, name) =>
      name === 'id'
        ? { value: id(), enumerable: true, configurable: true, writable: true }
        : Reflect.getOwnPropertyDescriptor(target, name),
  })
}

export const ItemValueKey: InjectionKey<() => unknown> = Symbol('ListItemValue')
export const GroupLabelKey: InjectionKey<(id: string | undefined, clear?: boolean) => void> =
  Symbol('ListGroupLabel')

type Slot = (arg: any) => VNode[]

const stated = new WeakMap<Slot, Slot>()

/** A default slot given the state both as its own members and as `state`; the same function for the same slot. */
export const withState = (slot: Slot): Slot => {
  let wrapped = stated.get(slot)
  if (!wrapped) {
    wrapped = (arg) => slot({ ...arg.state, ...arg })
    stated.set(slot, wrapped)
  }
  return wrapped
}

/**
 * An item: its own key, its row's index inside a Virtualizer, its value for its indicator. With
 * `rowProps`, the row's ARIA attributes are the item's (a Virtualizer in a Select).
 */
export const listItemLife =
  (rowProps = false): PartLife =>
  (_instance, props, attrs) => {
    const key = useId()
    const row = useVirtualizerItem()
    provide(ItemValueKey, () => props.value ?? null)
    return {
      props: withProps(props, {
        partKey: () => key,
        index: () => props.index ?? row.channel?.index,
      }),
      get attrs() {
        const extra = rowProps ? row.channel?.elementProps : undefined
        return extra ? { ...extra, ...attrs } : attrs
      },
      children: (slot) => slot && withState(slot),
    }
  }

/** An item's text: it belongs to an item. */
export const listItemTextLife =
  (name: string): PartLife =>
  () => {
    if (!inject(ItemValueKey, undefined)) {
      throw new Error(
        `Base UI: ${name}ItemContext is missing. ${name}Item parts must be placed within <${name}.Item>.`,
      )
    }
  }

/** A group: the id of its label names it. */
export const listGroupLife: PartLife = (_instance, props) => {
  const labelId = shallowRef<string | undefined>(undefined)
  provide(GroupLabelKey, (id, clear) => {
    // A label that leaves clears the id only while it is still the group's.
    if (!clear || labelId.value === id) labelId.value = clear ? undefined : id
  })
  return { props: withProps(props, { labelId: () => labelId.value }) }
}

/** A group label: its id (the author's or a generated one) is its group's `aria-labelledby`. */
export function listGroupLabelLife(name: string): PartLife {
  const life: PartLife = (_instance, props, attrs) => {
    const id = useBaseUiId(() => props.id as string | undefined)
    const setLabelId = inject(GroupLabelKey, undefined)
    if (!setLabelId) {
      throw new Error(
        `Base UI: ${name}GroupContext is missing. ${name}Group parts must be placed within <${name}.Group>.`,
      )
    }
    watch(
      id,
      (next, _, onCleanup) => {
        setLabelId(next)
        onCleanup(() => setLabelId(next, true))
      },
      { immediate: true, flush: 'sync' },
    )
    return { attrs: withId(attrs, () => id.value) }
  }
  life.props = { id: String }
  return life
}

/**
 * An item's indicator: it is mounted while its item is selected, and until its exit animation
 * ends. `selected` reads the selection of the item whose value the getter gives.
 */
export function listIndicatorLife(
  name: string,
  selected: (value: () => unknown) => { readonly value: boolean },
): PartLife {
  return (_instance, props, _attrs, element) => {
    const value = inject(ItemValueKey, undefined)
    if (!value) {
      throw new Error(
        `Base UI: ${name}ItemContext is missing. ${name}Item parts must be placed within <${name}.Item>.`,
      )
    }
    const key = useId()
    const isSelected = selected(value)
    const { mounted, transitionStatus } = useMountTransition(
      () => isSelected.value,
      () => (element() as HTMLElement | undefined) ?? null,
    )
    return {
      props: withProps(props, {
        partKey: () => key,
        value,
        keepMounted: () => Boolean(props.keepMounted) || mounted.value,
        transitionStatus: () => transitionStatus.value,
      }),
      children: (slot) => (slot ? withState(slot) : () => [createTextVNode('✔️')]),
    }
  }
}

/**
 * A part's children in a boundary of their own: the part renders again for its own state (a class,
 * a style) and its children render again only when the consumer's slot changes.
 */
export function boundedSlot() {
  let source: Slot | undefined
  let content: (() => VNode[]) | undefined
  let latest: any
  return (slot: Slot | undefined): Slot | undefined => {
    if (!slot) return slot
    if (slot !== source) {
      source = slot
      content = () => slot(latest)
    }
    return (arg) => {
      latest = arg
      return [renderSlotBoundary(content)!]
    }
  }
}
