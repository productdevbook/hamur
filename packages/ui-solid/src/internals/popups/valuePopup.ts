import { createSignal, onCleanup, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { popupStoreSelectors } from '@hamur/ui-dom/popups/store'
import type { PopupStoreContext, PopupStoreState } from '@hamur/ui-dom/popups/store'
import { afterAnimations } from '@hamur/ui-dom/popups/animations'
import { Frame } from '@hamur/ui-dom/popups/timeout'
import { createSettledEffectOn, watchPre } from './effects'
import type { Getter } from './effects'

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

/** Runs `onComplete` once animations end, restarting when `open` or `restartKey` change. */
export function useOpenChangeComplete(options: {
  enabled?: Getter<boolean> | undefined
  open: Getter<boolean>
  element: { current: HTMLElement | null }
  restartKey?: Getter<unknown> | undefined
  onComplete: () => void
}) {
  const { enabled, open, element, restartKey, onComplete } = options
  // Without animations to await (jsdom, `BASE_UI_ANIMATIONS_DISABLED`), `onComplete` runs inside
  // the effect, and the unmount it makes turns `enabled` off: the run upstream makes for that only
  // aborts the finished wait, and in Solid it was the effect re-running for its own write.
  let running = false
  let completedInRun = false
  createSettledEffectOn(
    () => [enabled?.() ?? true, open(), restartKey?.()],
    () => {
      const current = element.current
      if (!(enabled?.() ?? true) || !current) {
        return undefined
      }
      const controller = new AbortController()
      running = true
      afterAnimations(
        current,
        open(),
        () => {
          completedInRun ||= running
          onComplete()
        },
        controller.signal,
      )
      running = false
      return () => controller.abort()
    },
    // Called before and after the run: after a completion in the run, `enabled` is off.
    () => {
      const result = [enabled ? !completedInRun && enabled() : true, open(), restartKey?.()]
      completedInRun = false
      return result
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
  element: { readonly current: HTMLElement | null },
) {
  const [mounted, setMounted] = createSignal(untrack(getOpen), { ownedWrite: true })
  const [transitionStatus, setTransitionStatus] = createSignal<'starting' | 'ending' | undefined>(
    undefined,
    { ownedWrite: true },
  )
  const frame = new Frame()
  onCleanup(() => frame.cancel())
  watchPre(getOpen, (value) => {
    frame.cancel()
    if (value) {
      setMounted(true)
      setTransitionStatus('starting')
      frame.request(() => setTransitionStatus(undefined))
    } else if (untrack(mounted)) {
      setTransitionStatus('ending')
    }
  })
  useOpenChangeComplete({
    enabled: () => !getOpen(),
    open: getOpen,
    element: element as { current: HTMLElement | null },
    onComplete() {
      if (!untrack(getOpen)) {
        setMounted(false)
        setTransitionStatus(undefined)
      }
    },
  })
  return { mounted, transitionStatus }
}

/**
 * A label of an item or a placeholder as a React node renders: text for a string or a number, the
 * nodes for JSX (or a function that returns it), nothing for `null`, `undefined` and booleans.
 */
export function renderLabel(label: unknown): JSX.Element {
  if (typeof label === 'string' || typeof label === 'number' || typeof label === 'bigint') {
    return String(label)
  }
  if (label == null || typeof label === 'boolean') {
    return undefined
  }
  if (typeof label === 'function') {
    return (label as () => JSX.Element)()
  }
  return label as JSX.Element
}
