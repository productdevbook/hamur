import { platform } from '@hamur/ui-utils/platform'
import { createClick, createClickState } from './click'
import type { UseClickProps } from './click'
import { at } from './popupRuntime'
import type { Cleanup, PopupPart, PopupRuntimeBase } from './popupRuntime'
import { applyTriggerData, TriggerRegistration } from './triggerRegistration'

type Props = Record<string, any>
type Add = (deps: () => unknown[], run: () => Cleanup) => void

/** What a press-opened popup's triggers share (Popover's and Dialog's). */
export interface ClickTriggerConfig {
  /** The dismissal's reference handlers (`useDismiss`'s `reference`). */
  readonly referenceProps: Props
  /** The trigger data the store takes from the trigger that mounted the popup. */
  data(props: Props): Record<string, unknown>
  stickIfOpen?: boolean | (() => boolean) | undefined
  /** The mouse event that presses the trigger (`useClick`'s `event`). */
  event?: 'click' | 'mousedown' | undefined
  /** The press options of a trigger, read when a press is handled (a Menu's depend on its props). */
  click?: ((props: Props) => UseClickProps) | undefined
}

/**
 * The triggers of a popup that opens on press: registration, the data forwarded to the store,
 * `useClick` and the open method (`useOpenMethodTriggerProps`). A component's own trigger
 * behavior goes in `bind`'s `extend` and around `event`.
 */
export function createClickTriggers(base: PopupRuntimeBase, config: ClickTriggerConfig) {
  const { store, effects } = base
  const clicks = new WeakMap<Element, ReturnType<typeof createClick>>()
  const pointer = { last: '' }
  const setOpenMethod = (type: string) => {
    if (!store.select('open')) {
      store.set('openMethod', type || (platform.os.ios ? 'touch' : ''))
    }
  }

  // One pass for all of a trigger's effects: a pass reads every effect of the popup's triggers.
  function bind(
    element: HTMLElement,
    part: PopupPart,
    extend?: (add: Add, id: () => string | undefined) => void,
  ) {
    let release!: () => void
    effects.hold(() => (release = connectTrigger(element, part, extend)))
    return release
  }
  function connectTrigger(
    element: HTMLElement,
    part: PopupPart,
    extend?: (add: Add, id: () => string | undefined) => void,
  ) {
    base.connect()
    const props = () => part.props
    const id = () => props().key as string | undefined
    const data = () => ({ ...config.data(props()) })
    const registration = new TriggerRegistration()
    const register = () => {
      registration.register(store, id(), element)
      applyTriggerData(store, id(), element, data())
    }
    register()
    const cleanups: (() => void)[] = []
    const add: Add = (deps, run) => {
      cleanups.push(effects.add(deps, run))
    }
    add(
      () => [id()],
      () => register(),
    )
    add(
      () => [store.select('isMountedByTrigger', id()), ...Object.values(data())],
      () => {
        if (store.select('isMountedByTrigger', id())) {
          store.update({ activeTriggerElement: element, ...data() })
        }
      },
    )
    extend?.(add, id)
    const stopProps = part.watchProps?.(effects.flush)
    const clickState = createClickState()
    const click = createClick(
      () => ({
        stickIfOpen: config.stickIfOpen,
        event: config.event,
        ...config.click?.(props()),
        store: store as never,
      }),
      clickState,
    )
    clicks.set(element, click)
    return () => {
      stopProps?.()
      clicks.delete(element)
      clickState.frame.cancel()
      clickState.touchOpenTimeout.clear()
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      registration.register(store, id(), null)
    }
  }

  /** A trigger's press events, after the author's handler (rule 9); false for any other type. */
  function event(type: string, event: Event, element: Element) {
    const click = clicks.get(element)
    const synthetic = at(event, element)
    const { referenceProps } = config
    switch (type) {
      case 'pointerdown':
        if (!event.defaultPrevented) pointer.last = (event as PointerEvent).pointerType
        if (!event.defaultPrevented) setOpenMethod((event as PointerEvent).pointerType)
        referenceProps.onPointerDown(synthetic)
        click?.onPointerDown(synthetic)
        return true
      case 'mousedown':
        click?.onMouseDown(synthetic)
        return true
      case 'keydown':
        referenceProps.onKeyDown(synthetic)
        click?.onKeyDown()
        return true
      case 'click': {
        const detail = (event as MouseEvent).detail
        setOpenMethod(detail === 0 ? 'keyboard' : pointer.last)
        pointer.last = ''
        referenceProps.onClick(synthetic)
        click?.onClick(synthetic)
        return true
      }
      default:
        return false
    }
  }

  return { bind, event }
}
