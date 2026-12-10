import { computed, defineComponent, h, isRef, onBeforeUnmount, shallowRef, watch } from 'vue'
import type { Component, PropType, Ref } from 'vue'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { popupStoreSelectors } from '@hamur/ui-dom/popups/store'
import type { PopupStoreContext, PopupStoreState } from '@hamur/ui-dom/popups/store'
import { Frame } from '@hamur/ui-dom/popups/timeout'
import { transitionStatusMapping } from './internals'
import { ATTRS, renderElement } from './useRender'
import { injectInstance } from './primitive'
import type { RenderProp } from './useRender'
import { useOpenChangeComplete } from './animations'

/**
 * State common to popups that pick a value from a list of items: Select, Combobox and
 * Autocomplete.
 */
export type ValuePopupState = PopupStoreState<unknown> & {
  id: string | undefined
  labelId: string | undefined

  itemToStringLabel?: ((item: any) => string) | undefined
  isItemEqualToValue: (itemValue: any, selectedValue: any) => boolean

  selectedValue: any
  selectionMode: 'single' | 'multiple' | 'none'

  /** Whether the popup subtree is mounted while closed, so the items can register. */
  forceMounted: boolean
  openMethod: string | null

  activeIndex: number | null
  selectedIndex: number | null

  triggerElement: HTMLElement | null
  listElement: HTMLElement | null
  popupSide: string | null

  disabled: boolean
  readOnly: boolean
  required: boolean
  modal: boolean
}

/** Non-reactive values common to popups that pick a value from a list of items. */
export type ValuePopupContext<ChangeEventDetails> = PopupStoreContext<ChangeEventDetails> & {
  /** Item elements in list order. */
  readonly listRef: { current: Array<HTMLElement | null> }
  /** Item text labels in list order, used for typeahead. */
  readonly labelsRef: { current: Array<string | null> }
  /** Item values in list order. */
  readonly valuesRef: { current: Array<any> }
}

type S = ValuePopupState

export const valuePopupSelectors = {
  ...popupStoreSelectors,
  id: (state: S) => state.id,
  labelId: (state: S) => state.labelId,

  itemToStringLabel: (state: S) => state.itemToStringLabel,
  isItemEqualToValue: (state: S) => state.isItemEqualToValue,

  selectedValue: (state: S) => state.selectedValue,
  selectionMode: (state: S) => state.selectionMode,

  forceMounted: (state: S) => state.forceMounted,
  openMethod: (state: S) => state.openMethod,

  activeIndex: (state: S) => state.activeIndex,
  selectedIndex: (state: S) => state.selectedIndex,
  isActive: (state: S, index: number) => state.activeIndex === index,

  triggerElement: (state: S) => state.triggerElement,
  listElement: (state: S) => state.listElement,
  popupSide: (state: S) => state.popupSide,
  // The popup anchors to the element the Root keeps in `anchorElement` rather than to the element
  // that opened it.
  anchor: (state: S) => state.anchorOverride ?? state.anchorElement,

  disabled: (state: S) => state.disabled,
  readOnly: (state: S) => state.readOnly,
  required: (state: S) => state.required,
  modal: (state: S) => state.modal,
}

type AnyStore = {
  read(key: any, ...args: any[]): any
  select(key: any, ...args: any[]): any
  observe(key: any, listener: (value: any, oldValue: any) => void): () => void
}

/** A computed read of a store selector, tracked for the selector's own result only. */
export function useSelector<T = any>(
  store: AnyStore | Ref<AnyStore>,
  key: string,
  ...args: (() => unknown)[]
) {
  return computed<T>(() => {
    const target = isRef(store) ? store.value : store
    return target.read(key, ...args.map((arg) => arg())) as T
  })
}

const sharedSelections = new WeakMap<object, Map<string, Readonly<Ref<unknown>>>>()

/**
 * A selector without arguments that every item reads, shared by all of them: one ref per store
 * and selector, set from a store subscription when the result changes. A computed per item would
 * be notified by every store update, and each item would then check it again.
 */
export function useSharedSelector<T>(store: AnyStore, key: string): Readonly<Ref<T>> {
  let selections = sharedSelections.get(store)
  if (!selections) {
    selections = new Map()
    sharedSelections.set(store, selections)
  }
  let selection = selections.get(key)
  if (!selection) {
    const value = shallowRef<unknown>(undefined)
    store.observe(key, (next) => {
      value.value = next
    })
    selection = value
    selections.set(key, selection)
  }
  return selection as Readonly<Ref<T>>
}

/**
 * The visually hidden input of a control without a native input (Select, Combobox) is only needed
 * for submission, constraint validation, autofill, Field validation or focus via `inputRef`.
 * Otherwise it can be `type="hidden"`, which password managers skip.
 */
export function getHiddenInputType(
  inField: boolean,
  name: string | undefined,
  autoComplete: string | undefined,
  required: boolean,
  inputRef: unknown,
) {
  return inField || name || autoComplete || required || inputRef ? undefined : 'hidden'
}

/** The part-level props every element part takes. */
export const elementProps = {
  render: { type: [Object, Function] as PropType<RenderProp<any>>, default: undefined },
}

/** A list's Separator: `part`, the slot of the root of `primitive` it is in, a plain `<div>` outside one. */
export const listSeparator = (name: string, primitive: Primitive, part: () => Component) =>
  defineComponent({
    name,
    inheritAttrs: false,
    props: {
      ...elementProps,
      orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: undefined },
    },
    setup(props, { attrs, slots }) {
      if (injectInstance(primitive)) return () => h(part(), { ...attrs, ...props }, slots)
      return () => {
        const state = { orientation: props.orientation ?? 'horizontal' }
        return renderElement('div', {
          state,
          attrs,
          render: props.render,
          props: [{ role: 'presentation' }, ATTRS],
          children: () => slots.default?.(state),
        })
      }
    },
  })

/**
 * The transition status of an element that stays mounted through its exit, as upstream's
 * `useTransitionStatus` with `useOpenChangeComplete`: `'starting'` for a frame after it opens,
 * `'ending'` while its closing animations run.
 */
export function useMountTransition(getOpen: () => boolean, getElement: () => HTMLElement | null) {
  const transitionStatus = shallowRef<'starting' | 'ending' | undefined>(undefined)
  const mounted = shallowRef(getOpen())
  const frame = new Frame()
  onBeforeUnmount(() => frame.cancel())
  watch(
    getOpen,
    (value) => {
      frame.cancel()
      if (value) {
        mounted.value = true
        transitionStatus.value = 'starting'
        frame.request(() => {
          transitionStatus.value = undefined
        })
      } else if (mounted.value) {
        transitionStatus.value = 'ending'
      }
    },
    { flush: 'sync' },
  )
  useOpenChangeComplete({
    open: getOpen,
    element: {
      get current() {
        return getElement()
      },
    },
    onComplete() {
      if (!getOpen()) {
        mounted.value = false
        transitionStatus.value = undefined
      }
    },
  })
  return { mounted, transitionStatus }
}

/**
 * The indicator of a selected item. It renders only while the item is selected or `keepMounted`
 * is set, so an indicator that is not kept mounted does not pay for the transition.
 */
export function createItemIndicator(name: string, useSelected: () => () => boolean) {
  const Inner = /* @__PURE__ */ defineComponent({
    name: `${name}Inner`,
    inheritAttrs: false,
    props: {
      ...elementProps,
      selected: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
      const indicatorRef = { current: null as HTMLElement | null }
      const { transitionStatus } = useMountTransition(
        () => props.selected,
        () => indicatorRef.current,
      )
      return () => {
        const state = { selected: props.selected, transitionStatus: transitionStatus.value }
        return renderElement('span', {
          state,
          attrs,
          render: props.render,
          mapping: transitionStatusMapping as any,
          ref: (value: HTMLElement | null) => {
            indicatorRef.current = value
          },
          props: [{ 'aria-hidden': true }, ATTRS],
          children: () => slots.default?.(state) ?? '✔️',
        })
      }
    },
  })
  return defineComponent({
    name,
    inheritAttrs: false,
    props: {
      ...elementProps,
      keepMounted: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
      const selected = useSelected()
      return () => {
        const isSelected = selected()
        if (!(props.keepMounted || isSelected)) {
          return null
        }
        return h(Inner, { ...attrs, render: props.render, selected: isSelected }, slots)
      }
    },
  })
}
