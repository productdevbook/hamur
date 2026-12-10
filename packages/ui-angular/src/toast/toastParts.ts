import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal, Type } from '@angular/core'
import { toastManagerOf, toastPrimitive } from '@hamur/ui-dom/toast'
import type { ToastRuntime } from '@hamur/ui-dom/toast'
import { appendNodes, prependNodes } from '../internals/dom'
import { applyProps, createAppliedProps } from '../internals/applyProps'
import { injectDefaultInputs } from '../internals/defaultInputs'
import { createBaseUiId } from '../internals/ids'
import { useHostPresence } from '../internals/presence'
import {
  bindSlot,
  derived,
  evaluation,
  injectRoot,
  instanceOf,
  tokenOf,
} from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { markAdded } from '../internals/ssr'
import { ToastStore } from './toastStore'
import type { ToastManager, ToastManagerHandle, ToastObject } from './types'

/** The inputs of `ToastProvider` that a wrapping directive can give a default. */
export interface ToastProviderDefaultInputs {
  toastManager?: ToastManager
  timeout?: number
  limit?: number
}

interface Scope {
  toast?: () => ToastObject<any> | undefined
}

const TOAST_SCOPE = new InjectionToken<Scope>('BaseUiToastScope')
const POSITIONER_SCOPE = new InjectionToken<Scope>('BaseUiToastPositionerScope')

/** The toast a `Toast.Root` renders, for the parts inside it. */
export const provideToastScope: Provider = { provide: TOAST_SCOPE, useFactory: (): Scope => ({}) }
/** The toast a `Toast.Positioner` renders, for its arrow. */
export const provideToastPositionerScope: Provider = {
  provide: POSITIONER_SCOPE,
  useFactory: (): Scope => ({}),
}

/** A part of one toast: its slot is keyed by the toast's id and takes the toast. */
const keyed = (toast: () => ToastObject<any> | undefined): PartHooks => ({
  props: () => {
    const current = toast()
    return { key: current?.id ?? '', toast: current }
  },
})

/** The provider's toast list as a store. */
export const injectToastStore = () => new ToastStore(inject(tokenOf(toastPrimitive)))

export const injectToastProviderDefaults = (owner: object) =>
  injectDefaultInputs<ToastProviderDefaultInputs>(owner.constructor as Type<unknown>)

/** The provider's options, which the runtime takes after each change of its inputs. */
export function injectToastProvider(owner: {
  timeout: Signal<number | undefined>
  limit: Signal<number | undefined>
  toastManager: Signal<unknown>
}): PartHooks {
  const defaults = injectToastProviderDefaults(owner)
  const root = inject(tokenOf(toastPrimitive))
  const options = () => ({
    timeout: owner.timeout() ?? defaults.timeout ?? 5000,
    limit: owner.limit() ?? defaults.limit ?? 3,
    toastManager: owner.toastManager() ?? defaults.toastManager,
  })
  if (!root.server) {
    effect(() => {
      const next = options()
      untracked(() => (instanceOf(root).api as unknown as ToastRuntime).commit(next))
    })
  }
  return { options }
}

export function injectToastRoot(owner: { toast: () => ToastObject<any> }): PartHooks {
  inject(TOAST_SCOPE).toast = owner.toast
  return keyed(owner.toast)
}

/**
 * The positioner reads its toast from the list, as the list the toast came from: the input can lag
 * a render behind. A removed toast's element stays until the list renders again, with the index it had.
 */
export function injectToastPositioner(owner: {
  toast: () => ToastObject<any> | undefined
}): PartHooks {
  const root = injectRoot(toastPrimitive)
  const toasts = derived(
    root,
    (instance, tracker) => instance.view(tracker).state.toasts as ToastObject<any>[],
  )
  const metadata = derived(
    root,
    (instance, tracker) =>
      instance.view(tracker).state.toastMetadata as Map<
        string,
        { domIndex: number; visibleIndex: number }
      >,
  )
  const listed = computed(() => {
    const given = owner.toast()
    return toasts().value.find((toast) => toast.id === given?.id) ?? given
  })
  let lastIndex: number | undefined
  inject(POSITIONER_SCOPE).toast = listed
  return {
    ...keyed(listed),
    style: () => {
      const entry = metadata().value.get(listed()?.id ?? '')
      if (entry) {
        lastIndex = listed()?.transitionStatus === 'ending' ? entry.domIndex : entry.visibleIndex
      }
      return lastIndex === undefined ? undefined : { '--toast-index': lastIndex }
    },
  }
}

function scopeOf() {
  const scope = inject(TOAST_SCOPE, { optional: true })
  if (!scope?.toast) {
    throw new Error(
      'Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.',
    )
  }
  return scope as Required<Scope>
}

/** A part inside a `Toast.Root`. */
export function injectToastPart(_owner: object): PartHooks {
  return keyed(scopeOf().toast)
}

export function injectToastArrow(_owner: object): PartHooks {
  const scope = inject(POSITIONER_SCOPE, { optional: true })
  if (!scope?.toast) {
    throw new Error(
      'Base UI: ToastPositionerContext is missing. ToastPositioner parts must be placed within <Toast.Positioner>.',
    )
  }
  return keyed(scope.toast)
}

/**
 * The text a part shows: the text written in the template, else `fallback`. The part is in the
 * document only when there is something to show (upstream renders nothing otherwise).
 */
function injectToastText(host: HTMLElement, fallback: () => string | undefined, name: string) {
  const textNode = host.ownerDocument.createTextNode('')
  const present = signal(false)
  // A computed, so a new toast object with the same text does not run the effect again (it would
  // write the text, which the content observer of the root takes for a change, and loop).
  const text = computed(fallback)
  const refresh = () => {
    const value = untracked(text)
    const own = Array.from(host.childNodes).some(
      (node) =>
        node !== textNode &&
        (node.nodeType === 1 || (node.nodeType === 3 && (node as Text).data !== '')),
    )
    if (!own && value) {
      if (textNode.data !== value) {
        textNode.data = value
      }
      if (textNode.parentNode !== host) {
        prependNodes(host, markAdded(textNode))
      }
    } else if (textNode.parentNode) {
      textNode.remove()
    }
    present.set(own || Boolean(value))
  }
  effect(() => {
    text()
    untracked(refresh)
  })
  // The content written in the template can come and go on its own.
  if (typeof MutationObserver === 'function') {
    const observer = new MutationObserver(refresh)
    observer.observe(host, { childList: true, characterData: true, subtree: true })
    inject(DestroyRef).onDestroy(() => observer.disconnect())
  }
  useHostPresence(host, present, name)
  return present
}

function injectLabel(part: 'title' | 'description', owner: { id: () => string | undefined }) {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const scope = scopeOf()
  const own = createBaseUiId()
  const present = injectToastText(
    host,
    () => scope.toast()?.[part],
    `Toast${part === 'title' ? 'Title' : 'Description'}`,
  )
  // The label is registered by the id it has when it binds, so an element with no text has none.
  effect(() => {
    host.id = present() ? (owner.id() ?? own) : ''
  })
  return { ...keyed(scope.toast), present }
}

export const injectToastTitle = (owner: { id: () => string | undefined }) =>
  injectLabel('title', owner)

export const injectToastDescription = (owner: { id: () => string | undefined }) =>
  injectLabel('description', owner)

/** An action button: its text and props come from the toast's `actionProps`. */
export function injectToastAction(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const scope = scopeOf()
  const applied = createAppliedProps()
  injectToastText(host, () => scope.toast()?.actionProps?.children, 'ToastAction')
  effect(() => {
    const { children: _children, ...rest } = scope.toast()?.actionProps ?? {}
    untracked(() => applyProps(host, rest, applied))
  })
  return keyed(scope.toast)
}

/** Writes a part's evaluated attributes on an element the directive made itself. */
function writeAttributes(
  element: HTMLElement,
  attrs: Record<string, string | undefined>,
  written: Set<string>,
) {
  for (const name of written) {
    if (attrs[name] === undefined) element.removeAttribute(name)
  }
  written.clear()
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined) continue
    element.setAttribute(name, value)
    written.add(name)
  }
}

/** An element of a capability slot (a guard, the announcer) that is in the document while it is present. */
function injectCapabilityElement(
  root: Root,
  slot: string,
  props: Record<string, unknown>,
  tag: string,
  place: (element: HTMLElement) => void,
  fill?: (element: HTMLElement) => void,
  track?: () => unknown,
) {
  const element = (inject(ElementRef).nativeElement as HTMLElement).ownerDocument.createElement(tag)
  const slotProps = computed(() => props)
  const evaluated = evaluation(root, slot, slotProps)
  const written = new Set<string>()
  effect(() => {
    const present = evaluated.present()
    const attrs = evaluated.attrs()
    track?.()
    untracked(() => {
      if (present) {
        writeAttributes(element, attrs, written)
        fill?.(element)
        place(element)
      } else {
        element.remove()
      }
    })
  })
  bindSlot(root, slot, () => (evaluated.present() ? element : null), slotProps, undefined, {
    presence: false,
  })
  inject(DestroyRef).onDestroy(() => element.remove())
  return element
}

/**
 * The viewport's focus guards (one before it, one at each end inside it) and the region that
 * announces high-priority toasts after it: elements of the primitive's `guard` and `announcer`
 * slots that this directive makes.
 */
export function injectToastViewport(_owner: object): PartHooks {
  const root = injectRoot(toastPrimitive)
  if (root.server) return {}
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  injectCapabilityElement(root, 'guard', { key: 'before' }, 'span', (guard) => host.before(guard))
  injectCapabilityElement(root, 'guard', { key: 'start' }, 'span', (guard) =>
    prependNodes(host, guard),
  )
  injectCapabilityElement(root, 'guard', { key: 'end' }, 'span', (guard) =>
    appendNodes(host, guard),
  )
  const toasts = derived(root, (instance, tracker) => instance.view(tracker).state.toasts)
  const alerts = computed(() =>
    (toasts().value as ToastObject<any>[]).filter((toast) => toast.priority === 'high'),
  )
  injectCapabilityElement(
    root,
    'announcer',
    {},
    'div',
    (region) => host.after(region),
    (region) => {
      const doc = region.ownerDocument
      region.replaceChildren(
        ...alerts().map((toast) => {
          const alert = doc.createElement('div')
          alert.setAttribute('role', 'alert')
          alert.setAttribute('aria-atomic', 'true')
          const title = doc.createElement('div')
          title.textContent = toast.title ?? ''
          const description = doc.createElement('div')
          description.textContent = toast.description ?? ''
          appendNodes(alert, title, description)
          return alert
        }),
      )
    },
    alerts,
  )
  return {}
}

/**
 * The toasts and the functions that change them, for the `Toast.Provider` above the caller. Call
 * it from an injection context.
 */
export function injectToastManager<Data extends object = any>(): ToastManagerHandle<Data> {
  const root = inject(tokenOf(toastPrimitive), { optional: true })
  if (!root) {
    throw new Error('Base UI: injectToastManager must be used within <Toast.Provider>.')
  }
  const toasts = derived(root, (instance, tracker) => instance.view(tracker).state.toasts)
  return {
    toasts: computed(() => toasts().value) as ToastManagerHandle<Data>['toasts'],
    ...(toastManagerOf(instanceOf(root)) as Omit<ToastManagerHandle<Data>, 'toasts'>),
  }
}
