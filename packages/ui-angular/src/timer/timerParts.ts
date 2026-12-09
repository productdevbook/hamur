import {
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import {
  getTimerSegmentLabelText,
  getTimerSegmentText,
  getTimerSeparatorText,
  getTimerSnapshot,
  getTimerValueText,
  timerPrimitive,
} from '@hamur/ui-dom/timer'
import type { TimerApi, TimerView } from '@hamur/ui-dom/timer'
import { appendNodes } from '../internals/dom'
import { useDisabledGuard } from '../internals/disabledGuard'
import { injectModel } from '../internals/instanceModel'
import { injectOptimistic } from '../internals/optimistic'
import { createRoot, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState, markAdded, markWrapper } from '../internals/ssr'
import { useTriggerText } from '../internals/triggerText'

interface Owner {
  [member: string]: any
}

const numberOr =
  <T extends number | undefined>(fallback: T) =>
  (value: unknown): number | T =>
    value === null || value === undefined || value === '' ? fallback : numberAttribute(value)

export const toDuration = numberOr(undefined)
export const toInterval = numberOr<number>(1000)
export const toAmount = numberOr<number>(60000)

const tails = new WeakMap<HTMLElement, () => void>()
const values = new WeakMap<HTMLElement, () => void>()

/**
 * The Root's side the primitive leaves to the renderer: the callbacks are the `tick` and `complete`
 * outputs and the `now` input, the run is checked after every change, and the status region is
 * the last child.
 */
export function injectTimerRoot(owner: Owner): PartHooks {
  const root = injectRoot(timerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const optimistic = injectOptimistic(root, owner, 'value')
  const status = injectSlotElement(root, 'status', 'div')
  tails.set(host, () => appendNodes(host, status.element))

  if (!injectSsrState().server) {
    const value = injectModel(root, (state) => (state as TimerView).value)
    const api = () => instanceOf(root).api as unknown as TimerApi
    afterRenderEffect({
      read: () => {
        root.options?.()
        value()
        untracked(() => api().sync())
      },
    })
  }

  return {
    root,
    options: () => ({
      ...optimistic(),
      now: owner.now(),
      onTick: (time: unknown) => owner.tick.emit(time),
      onComplete: (details: unknown) => owner.complete.emit(details),
    }),
  }
}

export const appendTimerStatus = (host: HTMLElement) => tails.get(host)!()

function injectSnapshot() {
  const model = injectModel(injectRoot(timerPrimitive), (state, options) =>
    getTimerSnapshot(state as TimerView, options as never),
  )
  return computed(() => model().value)
}

/** The drawn text: "4:59". */
export function injectTimerFormatted() {
  const snapshot = injectSnapshot()
  return computed(() => snapshot().formatted)
}

/** The shown time by unit. */
export function injectTimerTime() {
  const snapshot = injectSnapshot()
  return computed(() => snapshot().time)
}

/** A part outside a Root renders on an instance of its own, whose `outside` option shows no time. */
export function injectTimerPart(_owner: object): PartHooks {
  if (inject(tokenOf(timerPrimitive), { optional: true })) return {}
  const root = createRoot(timerPrimitive)
  root.options = signal({ outside: true }) as Signal<Record<string, unknown>>
  inject(DestroyRef).onDestroy(() => root.instance?.destroy())
  return { root }
}

const nameProps = (authored?: Record<string, string>) => ({
  'aria-label': authored?.['aria-label'],
  'aria-labelledby': authored?.['aria-labelledby'],
})

/**
 * The visually hidden long form for screen readers and the drawn text, or the content the
 * template gives, in two elements after it.
 */
export function injectTimerValue(owner: Owner): PartHooks {
  const hooks = injectTimerPart(owner)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  if (hooks.root) return { ...hooks, props: nameProps }
  const root = injectRoot(timerPrimitive)
  const spoken = injectSlotElement(root, 'valueSpoken', 'span')
  const drawn = injectSlotElement(root, 'valueDrawn', 'span')
  const text = injectModel(root, (state, options) =>
    getTimerValueText(state as TimerView, options as never),
  )
  // Whether the template gave the Value content of its own; known after content init.
  const own = signal<boolean | null>(null)

  effect(() => {
    const { spoken: next } = text().value
    untracked(() => {
      if (spoken.element.textContent !== next) spoken.element.textContent = next
    })
  })
  effect(() => {
    const isOwn = own()
    const { formatted } = text().value
    untracked(() => {
      if (isOwn === false && drawn.element.textContent !== formatted) {
        drawn.element.textContent = formatted
      }
    })
  })

  values.set(host, () => {
    const content = Array.from(host.childNodes)
    for (const node of content) drawn.element.appendChild(node)
    if (content.length > 0) markWrapper(drawn.element)
    appendNodes(host, spoken.element, drawn.element)
    own.set(content.length > 0)
  })
  return { root, props: nameProps }
}

export const appendTimerValue = (host: HTMLElement) => values.get(host)?.()

/**
 * Keeps `text()` as the host's text while the host has no content of its own; content the
 * template gives it, now or later, replaces the text.
 */
function useFallbackText(host: HTMLElement, text: () => string | undefined) {
  const node = markAdded(host.ownerDocument.createTextNode(''))
  const hasOwn = () => Array.from(host.childNodes).some((child) => child !== node)
  const own = signal(false)
  const win = host.ownerDocument.defaultView
  if (win && typeof win.MutationObserver === 'function') {
    const observer = new win.MutationObserver(() => own.set(hasOwn()))
    observer.observe(host, { childList: true })
    inject(DestroyRef).onDestroy(() => observer.disconnect())
  }
  effect(() => {
    void own()
    const next = text()
    untracked(() => {
      if (hasOwn() || !next) {
        node.parentNode?.removeChild(node)
        return
      }
      if (node.data !== next) node.data = next
      if (node.parentNode !== host) host.appendChild(node)
    })
  })
}

function injectFallbackText(
  owner: object,
  read: (state: TimerView, options: never) => string | undefined,
) {
  const hooks = injectTimerPart(owner)
  const root: Root = hooks.root ?? injectRoot(timerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(root, (state, options) => read(state as TimerView, options as never))
  useFallbackText(host, () => model().value)
  return hooks
}

export const injectTimerSegment = (owner: Owner) =>
  injectFallbackText(owner, (state, options) => getTimerSegmentText(state, options, owner.unit()))

export const injectTimerSegmentLabel = (owner: Owner) =>
  injectFallbackText(owner, (state, options) =>
    getTimerSegmentLabelText(state, options, owner.unit(), owner.unitDisplay()),
  )

export const injectTimerSeparator = (owner: Owner) =>
  injectFallbackText(owner, (state, options) => getTimerSeparatorText(state, options))

/** A Trigger with a name of its own, or text, is not given the generated one. */
export function injectTimerTrigger(owner: Owner): PartHooks {
  const hooks = injectTimerPart(owner)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = useTriggerText(host)
  // Outside a Root the primitive gives no state, so the renderer's own guard would let a press through.
  if (hooks.root)
    useDisabledGuard(
      host,
      () => true,
      () => untracked(owner.focusableWhenDisabled),
    )
  return {
    ...hooks,
    props: (authored) => ({ ...nameProps(authored), text: text() }),
    // Outside a Root the primitive gives no state, and the guard of the author's listeners reads it.
    state: hooks.root ? () => ({ disabled: true, action: owner.action() }) : undefined,
  }
}
