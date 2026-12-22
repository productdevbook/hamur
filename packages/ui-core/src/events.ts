import * as REASONS from './reasons'

// A namespace, not an object: a bundle keeps only the reasons its code names.
export { REASONS }

export interface ChangeEventDetails<Reason extends string = string> {
  reason: Reason
  event: any
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
  trigger: Element | undefined
}

export function createChangeEventDetails<Reason extends string>(
  reason: Reason,
  event?: Event,
  trigger?: Element,
  custom?: object,
): ChangeEventDetails<Reason> {
  let canceled = false
  let propagationAllowed = false
  return {
    reason,
    event: event ?? new Event('base-ui'),
    cancel() {
      canceled = true
    },
    allowPropagation() {
      propagationAllowed = true
    },
    get isCanceled() {
      return canceled
    },
    get isPropagationAllowed() {
      return propagationAllowed
    },
    trigger,
    ...custom,
  }
}

export function createGenericEventDetails(reason: string, event?: Event, custom?: object) {
  return { reason, event: event ?? new Event('base-ui'), ...custom }
}

/** Handlers receive native events (Vue) or synthetic ones (React). */
export function toNativeEvent(event: any): Event {
  return event?.nativeEvent ?? event
}

export function isModifiedClick(event: {
  button?: number
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
  altKey?: boolean
}) {
  return (
    (event.button ?? 0) !== 0 ||
    Boolean(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
  )
}

export function dispatchClickWithModifiers(
  target: Element,
  source: { shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean },
  { detail = 0, pointerType = '' }: { detail?: number; pointerType?: string } = {},
) {
  const view = (target.ownerDocument.defaultView ?? window) as Window & typeof globalThis
  target.dispatchEvent(
    new view.PointerEvent('click', {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail,
      pointerType,
      shiftKey: source.shiftKey,
      ctrlKey: source.ctrlKey,
      altKey: source.altKey,
      metaKey: source.metaKey,
    }),
  )
}
