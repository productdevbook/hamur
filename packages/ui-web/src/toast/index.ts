import { createToastManagerCore } from '@hamur/ui-core'
import { generateId } from '@hamur/ui-utils/generateId'
import {
  keepLast,
  placeToasts,
  toastManagerOf,
  toastPrimitive,
  toastTags,
} from '@hamur/ui-dom/toast'
import type { RuntimeToast, ToastRuntime } from '@hamur/ui-dom/toast'
import { keyOf } from '../internals/composite'
import { portalHooks, takePortalsBack } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts, parentOf } from '../internals/primitive'
import type { Elements, PartHooks, RootElement } from '../internals/primitive'

type Props = Record<string, any>
type Manager = ReturnType<typeof toastManagerOf>

const NAME = `${ELEMENT_PREFIX}-toast`
const ROOT = `${NAME}-toast`
const POSITIONER = `${NAME}-positioner`
const RENDERER = { flushSync: (fn: () => void) => fn(), observeRoot: true }

/** The element that has the toast a part renders: its root, or its positioner. */
function ownerOf(host: Element, ...tags: string[]) {
  for (let node = parentOf(host); node; node = parentOf(node))
    if (tags.includes(node.localName)) return node as Element & Props
  return undefined
}

/** What each owner's parts call when the toast it was given is another object. */
const followers = new WeakMap<Element, Set<() => void>>()
const seen = new WeakMap<Element, unknown>()

/** The toast a root or a positioner is given: its id is the part's key, and its parts follow it. */
const owner: PartHooks = {
  options(host) {
    const toast = (host as Props).toast
    if (seen.get(host) !== toast) {
      seen.set(host, toast)
      for (const run of followers.get(host) ?? []) run()
    }
    return { key: toast?.id }
  },
}

/** A part of a toast: the toast its owner has, read again when the owner is given another. */
function within(
  tags: string[],
  sync?: (element: HTMLElement, toast: Props, host: Props) => void,
  observe = false,
) {
  return {
    options(host: HTMLElement) {
      const toast = ownerOf(host, ...tags)?.toast
      return toast ? { key: toast.id, toast } : {}
    },
    bind(element, _, { host, refresh }) {
      const parent = ownerOf(host, ...tags)
      if (!parent) return
      const run = () => {
        sync?.(element, parent.toast ?? {}, host)
        refresh()
      }
      if (!followers.has(parent)) followers.set(parent, new Set())
      followers.get(parent)!.add(run)
      sync?.(element, parent.toast ?? {}, host)
      // The author's own content comes and goes: the part shows the toast's text when there is none.
      const observer = observe ? new MutationObserver(run) : undefined
      observer?.observe(element, { childList: true, subtree: true, characterData: true })
      return () => {
        observer?.disconnect()
        followers.get(parent)?.delete(run)
      }
    },
  } satisfies PartHooks
}

/** A title or a description: the toast's text unless the author wrote content, and nothing without. */
function label(own: 'title' | 'description'): PartHooks {
  const written = new WeakMap<Element, string>()
  const generated = new WeakSet<Element>()
  const textOf = (toast: Props) =>
    typeof toast[own] === 'string' || typeof toast[own] === 'number' ? String(toast[own]) : ''
  // What is in the part and is not the text this part wrote is the author's.
  const authoredIn = (element: Element) =>
    element.childNodes.length > 0 && element.textContent !== (written.get(element) ?? '')
  // The id the toast's `aria-labelledby` and `aria-describedby` name: the part has one while it has content.
  const identify = (host: Element, shown: boolean) => {
    if (shown && !host.id) {
      host.id = keyOf(host)
      generated.add(host)
    } else if (!shown && generated.has(host)) {
      host.removeAttribute('id')
      generated.delete(host)
    }
  }
  const base = within(
    [ROOT],
    (element, toast) => {
      const authored = authoredIn(element)
      const text = authored ? '' : textOf(toast)
      if (!authored && element.textContent !== text) element.textContent = text
      if (!authored) written.set(element, text)
      const shown = authored || Boolean(text)
      element.toggleAttribute('hidden', !shown)
      identify(element, shown)
    },
    true,
  )
  return {
    ...base,
    options(host) {
      identify(host, authoredIn(host) || Boolean(textOf(ownerOf(host, ROOT)?.toast ?? {})))
      return base.options(host)
    },
  }
}

const listeners = new WeakMap<Element, Map<string, EventListener>>()

const copy = (control: HTMLElement, props: Props) => {
  const held = listeners.get(control) ?? new Map<string, EventListener>()
  listeners.set(control, held)
  for (const name in props) {
    const value = props[name]
    if (name === 'children' || value === undefined) continue
    if (typeof value === 'function' && /^on[A-Z]/.test(name)) {
      const type = name.slice(2).toLowerCase()
      if (held.get(type) === value) continue
      if (held.has(type)) control.removeEventListener(type, held.get(type)!)
      held.set(type, value)
      control.addEventListener(type, value)
    } else if (name === 'className') control.setAttribute('class', String(value))
    else control.setAttribute(name, value === true ? '' : String(value))
  }
}

/** The action: the toast's `actionProps` on the author's button, which is hidden without content. */
const action = within([ROOT], (control, toast) => {
  const props = (toast.actionProps ?? {}) as Props
  copy(control, props)
  if (typeof props.children === 'string' && control.textContent !== props.children)
    control.textContent = props.children
  control.toggleAttribute('hidden', !control.childNodes.length)
})

const viewport: PartHooks = {
  bind(element, instance, { host }) {
    const doc = element.ownerDocument
    const make = (part: string, key?: string) => {
      const created = doc.createElement(`${NAME}-${part}`) as Props
      if (key) created.key = key
      return created as HTMLElement
    }
    const [before, start, end] = ['before', 'start', 'end'].map((key) => make('guard', key))
    const announcer = make('announcer')
    host.before(before)
    host.prepend(start)
    host.append(end)
    host.after(announcer)
    const template = host.querySelector(':scope > template') as HTMLTemplateElement | null
    const clones = new Map<string, Element[]>()
    // A toast the page appends lands after the end guard: move the guard, as a moved toast rebinds.
    const stopGuard = template ? undefined : keepLast(host, end)
    // A toast is the template's content, as a framework's list renders each of its toasts.
    const stopList = instance.watch((tracker) => {
      const toasts = (instance.view(tracker).state as Props).toasts as RuntimeToast[]
      if (!template) return
      const ids = new Set(toasts.map((toast) => toast.id))
      for (const [id, nodes] of clones)
        if (!ids.has(id)) {
          for (const node of nodes) node.remove()
          clones.delete(id)
        }
      for (const toast of toasts) {
        const give = (nodes: Element[]) => {
          for (const node of nodes)
            for (const owned of [node, ...node.querySelectorAll(`${ROOT},${POSITIONER}`)])
              if (owned.matches(`${ROOT},${POSITIONER}`)) (owned as Props).toast = toast
        }
        const held = clones.get(toast.id)
        if (held) give(held)
        else {
          const content = doc.importNode(template.content, true)
          content.replaceChildren(...content.children)
          const nodes = [...content.children]
          clones.set(toast.id, nodes)
          // Before the clone connects, so its parts find the toast when they bind.
          give(nodes)
          end.before(content)
        }
      }
      placeToasts(toasts, (id) => clones.get(id), end)
    })
    return () => {
      stopGuard?.()
      stopList()
      for (const nodes of clones.values()) for (const node of nodes) node.remove()
      for (const node of [before, start, end, announcer]) node.remove()
    }
  },
}

/** What a screen reader hears of the high priority toasts, read again as the five render it. */
const announcer: PartHooks = {
  bind(element, instance, part) {
    const doc = element.ownerDocument
    const stop = instance.watch((tracker) => {
      const state = instance.view(tracker).state as Props
      const high = (state.toasts as RuntimeToast[]).filter((toast) => toast.priority === 'high')
      const present = part.evaluate(tracker).present
      // After the part's own write, which puts aside the children of an absent one.
      queueMicrotask(() => {
        const text = (value: unknown) => {
          const div = doc.createElement('div')
          div.textContent = typeof value === 'string' ? value : ''
          return div
        }
        element.replaceChildren(
          ...(present ? high : []).map((toast) => {
            const alert = doc.createElement('div')
            alert.setAttribute('role', 'alert')
            alert.setAttribute('aria-atomic', 'true')
            alert.append(text(toast.title), text(toast.description))
            return alert
          }),
        )
      })
    })
    return stop
  },
}

const provider: PartHooks = {
  options: () => ({ renderer: RENDERER }),
  bind(_, instance, { host }) {
    const api = () => instance.api as unknown as ToastRuntime
    Object.defineProperties(host, {
      toasts: { configurable: true, get: () => (instance.state as Props).toasts },
      manager: { configurable: true, get: () => toastManagerOf(instance) },
    })
    const commit = instance.watch((tracker) => {
      const { timeout, limit, toastManager } = instance.view(tracker).options as Props
      api().commit({ timeout, limit, toastManager })
    })
    let last = (instance.state as Props).toasts
    const list = instance.watch((tracker) => {
      const { toasts } = instance.view(tracker).state as Props
      if (toasts === last) return
      last = toasts
      host.dispatchEvent(
        new CustomEvent('toastschange', { detail: { value: toasts }, composed: true }),
      )
    })
    return () => {
      commit()
      list()
      delete (host as Props).toasts
      delete (host as Props).manager
      takePortalsBack(host)
    }
  },
}

const parts = defineParts(toastPrimitive, toastTags, {
  parts: {
    root: provider,
    viewport,
    announcer,
    portal: portalHooks,
    toast: owner,
    positioner: owner,
    content: within([ROOT]),
    title: label('title'),
    description: label('description'),
    action,
    close: within([ROOT]),
    arrow: within([POSITIONER]),
  },
})

type Parts = Elements<typeof toastPrimitive, typeof toastTags>
type ProviderElement = RootElement<typeof toastPrimitive> & {
  /** The toasts, as the root keeps them; `toastschange` follows each change. */
  readonly toasts: RuntimeToast[]
  /** `add`, `close`, `update` and `promise`, the same functions for the element's life. */
  readonly manager: Manager
}

/** Creates a manager that works outside of the page's elements: give it to `<hamur-toast>`'s `toastManager`. */
export const createToastManager = () => createToastManagerCore(() => generateId('toast'))

/** A stack of notifications: `<hamur-toast>` holds them, `<hamur-toast-viewport>` shows them. */
export const Toast: {
  Provider: { new (): ProviderElement; prototype: ProviderElement }
  Viewport: Parts['Viewport']
  Portal: Parts['Portal']
  Root: Parts['Toast']
  Content: Parts['Content']
  Title: Parts['Title']
  Description: Parts['Description']
  Action: Parts['Action']
  Close: Parts['Close']
  Positioner: Parts['Positioner']
  Arrow: Parts['Arrow']
  createToastManager: typeof createToastManager
} = {
  Provider: parts.Root as unknown as { new (): ProviderElement; prototype: ProviderElement },
  Viewport: parts.Viewport,
  Portal: parts.Portal,
  Root: parts.Toast,
  Content: parts.Content,
  Title: parts.Title,
  Description: parts.Description,
  Action: parts.Action,
  Close: parts.Close,
  Positioner: parts.Positioner,
  Arrow: parts.Arrow,
  createToastManager,
}
