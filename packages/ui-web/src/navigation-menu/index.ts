import { awakeApi } from '@hamur/ui-core/primitive/index'
import { navigationMenuPrimitive, navigationMenuTags } from '@hamur/ui-dom/navigation-menu'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import { keyOf } from '../internals/composite'
import { definePopup, treeParents } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { instanceOf, parentOf, place } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-navigation-menu`
const ITEM = `${ROOT}-item`
const POSITIONER = `${ROOT}-positioner`
const CAPTURED = ['mousedown', 'pointerdown', 'mouseup', 'touchend', 'touchmove', 'click']
let sequence = 0

const up = (host: Element, name: string) => {
  for (let node = parentOf(host); node; node = parentOf(node))
    if (node.localName === name) return node
  return null
}

/** The value an item gives its trigger, icon and content: its `value`, else a generated key. */
const valueOf = (host: Element) => {
  const item = (host.localName === ITEM ? host : up(host, ITEM)) as (Element & Props) | null
  return item ? (item.value ?? item.getAttribute('value') ?? keyOf(item)) : undefined
}

const roleOf = (role: string): PartHooks => ({
  bind(element) {
    element.setAttribute('role', role)
    return () => element.removeAttribute('role')
  },
})

const nodes = new WeakMap<Element, string>()
const runtimeOf = (instance: Parameters<typeof awakeApi>[0]) =>
  awakeApi(instance) as NavigationMenuRuntime | null

const content: PartHooks = {
  options: (host) => ({ key: valueOf(host) }),
  bind(element, instance, { host }) {
    const key = valueOf(host)
    const dropped = element.ownerDocument.createElement('div')
    let target: HTMLElement | null | undefined
    const settle = () => {
      const api = runtimeOf(instance)
      const mounted = api ? api.contentRendered(key) : false
      const keep = Boolean((host as Props).keepMounted)
      const next = api?.viewportTarget() ?? null
      if (!mounted && !keep) {
        target = undefined
        treeParents.delete(host)
        place(host, dropped)
      } else if (next && target !== next) {
        target = next
        treeParents.set(host, next)
        place(host, next)
      } else if (host.parentElement === dropped) place(host, null)
    }
    let release: (() => void) | undefined
    const connect = () => {
      const api = runtimeOf(instance)
      if (api && !release) release = api.subscribeViewport(settle)
      settle()
    }
    const stopWatch = instance.watch((tracker) => {
      const state = instance.view(tracker).state as Props
      state.contentMounted.has(key)
      connect()
    })
    connect()
    return () => {
      release?.()
      stopWatch()
      treeParents.delete(host)
      place(host, null)
    }
  },
}

const viewport: PartHooks = {
  bind(element, instance) {
    if (!element.id) element.id = `base-ui-nav-viewport${(sequence += 1)}`
    const api = runtimeOf(instance)
    if (up(element, POSITIONER)) return
    const inner = element.ownerDocument.createElement('div')
    inner.append(...element.childNodes)
    element.append(inner)
    api?.setViewportTarget(inner)
    return () => {
      api?.setViewportTarget(null)
      element.replaceChildren(...inner.childNodes)
    }
  },
}

const list: PartHooks = {
  bind(element, instance) {
    element.setAttribute('role', 'list')
    const handlers = CAPTURED.map((name) => {
      const handler = (event: Event) => runtimeOf(instance)?.listCapture(name, event)
      element.addEventListener(name, handler, true)
      return [name, handler] as const
    })
    return () => {
      for (const [name, handler] of handlers) element.removeEventListener(name, handler, true)
      element.removeAttribute('role')
    }
  },
}

/** A site's main navigation, with content that opens from its triggers: `<hamur-navigation-menu>` and its parts. */
export const NavigationMenu = definePopup(navigationMenuPrimitive, navigationMenuTags, {
  renderer(host, renderer) {
    return {
      listScope: true,
      flushSync(fn: () => void) {
        fn()
        const instance = instanceOf(host)
        if (instance) runtimeOf(instance)?.syncContents(() => instance.settle())
      },
      get nodeId() {
        let id = nodes.get(host)
        if (!id) {
          nodes.set(host, (id = `base-ui-nav-node-${(sequence += 1)}`))
          const parent = up(host, ROOT)
          renderer.tree?.addNode({ id, parentId: parent ? (nodes.get(parent) ?? null) : null })
        }
        return id
      },
    }
  },
  parts: {
    root: {
      bind(element, instance) {
        element.setAttribute('data-slot', 'navigation-menu')
        element.setAttribute('role', 'navigation')
        const stop = instance.watch((tracker) => {
          const state = instance.view(tracker).state as Props
          element.toggleAttribute('data-open', Boolean(state.open))
          element.toggleAttribute('data-nested', Boolean(state.nested))
        })
        return () => {
          stop()
          element.removeAttribute('data-open')
          element.removeAttribute('data-nested')
          element.removeAttribute('role')
        }
      },
      options: (host) => ({
        onValueChange(value: unknown, details: unknown) {
          ;(host as Props).onValueChange?.(value, details)
          host.dispatchEvent(
            new CustomEvent('valuechange', { detail: { value, details }, composed: true }),
          )
        },
      }),
    },
    item: { options: (host) => ({ key: valueOf(host) }), bind: roleOf('listitem').bind },
    popup: roleOf('navigation'),
    trigger: { options: (host) => ({ key: valueOf(host) }) },
    icon: {
      options: (host) => ({ key: valueOf(host) }),
      bind(element) {
        if (!element.textContent) element.textContent = '▼'
      },
    },
    content,
    viewport,
    list,
  },
})
