import { onDestroy, untrack } from 'svelte'
import { afterAnimations } from '@hamur/ui-dom/popups/animations'
import { popupStoreSelectors } from '@hamur/ui-dom/popups/store'
import type { PopupStoreContext, PopupStoreState } from '@hamur/ui-dom/popups/store'
import { Frame } from '@hamur/ui-dom/popups/timeout'
import { useEffectOn, watchPre } from './effects.svelte'
import type { Getter, Readable } from './effects.svelte'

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

/** A derived read of a store selector, tracked for the selector's own result only. */
export function useStoreValue<T = any>(
  store: { read(key: any, ...args: any[]): any },
  key: string,
  ...args: Getter<unknown>[]
): Readable<T> {
  const read = () => store.read(key, ...args.map((arg) => arg())) as T
  const value = $derived(read())
  // A derived of a destroyed component warns when read, and cleanups of other effects still read
  // it while they run. Once destroyed, read the store directly.
  let destroyed = false
  onDestroy(() => {
    destroyed = true
  })
  return {
    get value() {
      return destroyed ? untrack(read) : value
    },
  }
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

/** Writes an element to a ref object or callback. */
export function assignRef(ref: unknown, value: unknown) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref && typeof ref === 'object' && 'current' in ref) {
    ;(ref as { current: unknown }).current = value
  }
}

/** Runs `onComplete` once animations end, restarting when `open` or `restartKey` change. */
export function useOpenChangeComplete(options: {
  enabled?: Getter<boolean> | undefined
  open: Getter<boolean>
  element: { current: HTMLElement | null }
  restartKey?: Getter<unknown> | undefined
  onComplete: () => void
}) {
  const { enabled, open, element, restartKey, onComplete } = options
  // Upstream waits from a passive effect, so a close that completes at once (no animations)
  // commits after every effect of the change that closed the popup. Run from the effect below, a
  // closing submenu would unmount before its parent menu moves focus to the hovered item, and its
  // return focus would take focus back to its trigger. So a close that completes at once runs from
  // a later pass of the same flush: `deferredCompletion` schedules it, and the effect that reads
  // it runs after the effects already queued. An open completion stays in the pass that mounts the
  // popup, as upstream's does.
  let deferredCompletion = $state.raw<{ signal: AbortSignal } | null>(null)
  $effect(() => {
    const completion = deferredCompletion
    if (completion && !completion.signal.aborted) {
      untrack(onComplete)
    }
  })
  useEffectOn(
    () => [enabled?.() ?? true, open(), restartKey?.()],
    () => {
      const current = element.current
      if (!(enabled?.() ?? true) || !current) {
        return undefined
      }
      const controller = new AbortController()
      const isOpen = open()
      let synchronous = true
      afterAnimations(
        current,
        isOpen,
        () => {
          if (isOpen || !synchronous) {
            onComplete()
          } else {
            deferredCompletion = { signal: controller.signal }
          }
        },
        controller.signal,
      )
      synchronous = false
      return () => controller.abort()
    },
  )
}

/**
 * The transition status of an element that stays mounted through its exit, as upstream's
 * `useTransitionStatus` with `useOpenChangeComplete`: `'starting'` for a frame after it opens,
 * `'ending'` while its closing animations run.
 */
export function useMountTransition(
  getOpen: Getter<boolean>,
  getElement: Getter<HTMLElement | null>,
) {
  let transitionStatus = $state.raw<'starting' | 'ending' | undefined>(undefined)
  let mounted = $state.raw(untrack(getOpen))
  const frame = new Frame()
  onDestroy(() => frame.cancel())
  watchPre(getOpen, (value) => {
    frame.cancel()
    if (value) {
      mounted = true
      transitionStatus = 'starting'
      frame.request(() => {
        transitionStatus = undefined
      })
    } else if (untrack(() => mounted)) {
      transitionStatus = 'ending'
    }
  })
  useOpenChangeComplete({
    open: getOpen,
    element: {
      get current() {
        return getElement()
      },
    },
    onComplete() {
      if (!getOpen()) {
        mounted = false
        transitionStatus = undefined
      }
    },
  })
  return {
    get mounted() {
      return mounted
    },
    get transitionStatus() {
      return transitionStatus
    },
  }
}
