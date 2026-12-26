/**
 * What the menu parts need of the elements around them (the Vue `lives` of Menu, on web): the
 * key of an item and the group it sits in, the id a group's label gives it, a radio item's group,
 * an indicator's item with its exit transition, the menu or menubar a root is nested in, the
 * filter of the provider around a root, and a menubar's roving focus for its triggers.
 */
import { withMenuFilter, type MenuParentLink } from '@hamur/ui-dom/popups/menuRuntime'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import { afterAnimations } from '@hamur/ui-dom/popups/animations'
import type { MenubarApi } from '@hamur/ui-dom/menubar'
import { keyOf } from '../internals/composite'
import { instanceOf, parentOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

type Props = Record<string, any>

const ENDING = 'data-ending-style'

const families = ['menu', 'context-menu']
const named = (part: string) => families.map((family) => `${ELEMENT_PREFIX}-${family}-${part}`)
export const SUBMENU_ROOT = `${ELEMENT_PREFIX}-menu-submenu-root`
const FILTER_PROVIDER = `${ELEMENT_PREFIX}-menu-filter-provider`
const GROUPS = new Set([...named('group'), ...named('radio-group')])
const LABELS = new Set(named('group-label'))
const CHECKBOXES = new Set(named('checkbox-item'))
const RADIOS = new Set(named('radio-item'))

const up = (host: Element, names: ReadonlySet<string>) => {
  for (let node = parentOf(host); node; node = parentOf(node))
    if (names.has(node.localName)) return node
  return null
}
const keyed = (host: Element, control?: Element | null) => control?.id || host.id || keyOf(host)
const groupKey = (host: Element) => {
  const group = up(host, GROUPS)
  return group ? keyed(group) : undefined
}

/** The menu a submenu root is nested in, or the menubar a menu root is inside. */
function linkOf(host: Element): MenuParentLink | null {
  const submenu = host.localName === SUBMENU_ROOT
  for (let node = parentOf(host); node; node = parentOf(node)) {
    const instance = instanceOf(node)
    if (!instance) continue
    if (submenu && (instance.primitive.capabilities.popup as Props | undefined)?.nest === 'menu')
      return {
        type: 'menu',
        get runtime() {
          return instance.api as never
        },
      }
    if (!submenu && instance.primitive.name === 'menubar') {
      const api = instance.api as unknown as MenubarApi
      return { type: 'menubar', context: api.context, tree: api.tree, parentNodeId: api.nodeId }
    }
  }
  return null
}

/** What the root's renderer carries: its id, the menu or menubar it is nested in. */
export const menuRenderer = (kind: 'menu' | 'context-menu') => (host: Element) => ({
  rootId: host.id || keyOf(host),
  get parent() {
    return kind === 'menu' || host.localName === SUBMENU_ROOT ? linkOf(host) : null
  },
})

const parentMenu = (host: Element) => {
  for (let node = parentOf(host); node; node = parentOf(node)) {
    const instance = instanceOf(node)
    if ((instance?.primitive.capabilities.popup as Props | undefined)?.nest === 'menu')
      return instance
  }
  return undefined
}

const modalWarned = new WeakSet<Element>()
const providers = new WeakMap<Element, { key: string; value: Props }>()
/** The options of the filter provider directly around a root, one object while they hold. */
function filterOf(host: Element) {
  const provider = parentOf(host) as (Element & Props) | null
  if (provider?.localName !== FILTER_PROVIDER) return undefined
  const { filter, value, defaultValue, autoHighlight, locale } = provider
  const key = JSON.stringify([value, defaultValue, autoHighlight, String(locale)])
  const kept = providers.get(provider)
  if (kept && kept.key === key && kept.value.filter === filter) return kept.value
  const next = withMenuFilter({
    filter,
    value,
    defaultValue,
    autoHighlight: autoHighlight ?? false,
    locale,
    onValueChange: (text: string, details: unknown) => {
      provider.onValueChange?.(text, details)
      provider.dispatchEvent(
        new CustomEvent('valuechange', { detail: { value: text, details }, composed: true }),
      )
    },
  })
  providers.set(provider, { key, value: next })
  return next
}

const handlers = new WeakMap<Element, Map<string, (value: unknown, details: unknown) => void>>()
/** The `on<Key>Change` of a part as the property and an event; one function per element, so its props hold. */
function change(host: Element & Props, handler: string, event: string) {
  let own = handlers.get(host)
  if (!own) handlers.set(host, (own = new Map()))
  let fn = own.get(event)
  if (!fn) {
    fn = (value, details) => {
      host[handler]?.(value, details)
      host.dispatchEvent(new CustomEvent(event, { detail: { value, details }, composed: true }))
    }
    own.set(event, fn)
  }
  return fn
}

const isNamed = (host: Element) => host.hasAttribute('aria-label')

const refreshers = new WeakMap<Element, () => void>()

export function refreshFilter(provider: Element) {
  for (const child of provider.children) refreshers.get(child)?.()
}

const item = (control?: boolean): PartHooks => ({
  options: (host) => ({
    key: keyed(host, control ? host.firstElementChild : null),
    filterGroup: groupKey(host),
  }),
  bind(element, instance, { host }) {
    const key = keyed(host, control ? host.firstElementChild : null)
    const api = instance.api as unknown as { itemChildrenText?(key: string, text: string): void }
    api?.itemChildrenText?.(key, host.textContent?.trim() ?? '')
  },
})

const checkbox: PartHooks = {
  ...item(),
  options: (host) => ({
    ...item().options!(host),
    onCheckedChange: change(host as never, 'onCheckedChange', 'checkedchange'),
  }),
}

const radioItem: PartHooks = {
  options(host) {
    const group = up(host, GROUPS) as (Element & Props) | null
    return {
      ...item().options!(host),
      value: (host as Props).value ?? host.getAttribute('value') ?? undefined,
      disabled: Boolean((host as Props).disabled) || Boolean(group?.disabled),
      group: group ? keyed(group) : undefined,
    }
  },
  bind: item().bind,
}

const group = (radio: boolean): PartHooks => ({
  options(host) {
    const label = [...host.querySelectorAll(`${[...LABELS].join(',')}`)]
      .filter((candidate) => up(candidate, GROUPS) === host)
      .at(-1)
    if (label && !label.id) label.id = keyOf(label)
    return {
      key: keyed(host),
      filterGroup: groupKey(host),
      labelId: label?.id,
      ...(radio && {
        defaultValue:
          (host as Props).defaultValue ?? host.getAttribute('default-value') ?? undefined,
        onValueChange: change(host as never, 'onValueChange', 'valuechange'),
      }),
    }
  },
  bind(_, __, { host, refresh }) {
    refreshers.set(host, refresh)
    return () => refreshers.delete(host)
  },
})

const groupLabel: PartHooks = {
  options(host) {
    if (!host.id) host.id = keyOf(host)
    return {}
  },
  bind(_, __, { host }) {
    const owner = up(host, GROUPS)
    refreshers.get(owner as Element)?.()
  },
}

/** An item's indicator: its item's key and disabled state, and its own `keepMounted`. */
const indicator = (items: ReadonlySet<string>): PartHooks => ({
  options(host) {
    const parent = up(host, items) as (Element & Props) | null
    return {
      key: keyOf(host),
      item: parent ? keyed(parent) : undefined,
      disabled: Boolean(parent?.disabled),
      keepMounted: Boolean((host as Props).keepMounted),
    }
  },
  bind(element, instance, { host }) {
    const parent = up(host, items)
    if (!parent) return
    const key = keyed(parent)
    let checked: boolean | undefined
    let abort: AbortController | undefined
    const stop = instance.watch((tracker) => {
      const now = (instance.view(tracker).state as Props).checked.has(key) as boolean
      if (now) {
        abort?.abort()
        element.removeAttribute(ENDING)
      } else if (checked && (host as Props).keepMounted) {
        element.setAttribute(ENDING, '')
        abort = new AbortController()
        afterAnimations(
          element as HTMLElement,
          false,
          () => element.removeAttribute(ENDING),
          abort.signal,
        )
      }
      checked = now
    })
    return () => {
      stop()
      abort?.abort()
      element.removeAttribute(ENDING)
    }
  },
})

const menubarOf = (host: Element) => {
  for (let node = parentOf(host); node; node = parentOf(node)) {
    const instance = instanceOf(node)
    if (instance?.primitive.name === 'menubar') return instance.api as unknown as MenubarApi
  }
  return undefined
}

/** A trigger inside a Menubar: an item of its roving focus, disabled with it. */
const trigger: PartHooks = {
  options(host) {
    const api = menubarOf(host)
    if (!api) return {}
    return {
      disabled: Boolean((host as Props).disabled) || Boolean(api.context.disabled),
      menubar: { type: 'menubar', context: api.context, tree: api.tree, parentNodeId: api.nodeId },
      keyboardEventRelay: (event: never) => api.roving.relayKeyDown(event),
    }
  },
  bind(element, _, { host }) {
    const api = menubarOf(host)
    if (!api) return
    const tabStop = (stop: boolean) => element.setAttribute('tabindex', stop ? '0' : '-1')
    const unregister = api.roving.register(element, { nested: true, onTabStopChange: tabStop })
    tabStop(api.roving.elements[api.roving.highlightedIndex] === element)
    element.setAttribute('role', 'menuitem')
    const focus = (event: FocusEvent) => api.roving.onItemFocus(element, event)
    element.addEventListener('focusin', focus)
    return () => {
      element.removeEventListener('focusin', focus)
      unregister()
    }
  },
}

const named_ = (): PartHooks => ({ options: (host) => ({ named: isNamed(host) }) })

/** The hooks of the parts every menu family shares, over the popup capability's. */
export const menuHooks: Record<string, PartHooks> = {
  root: {
    options(host) {
      if (
        process.env.NODE_ENV !== 'production' &&
        !modalWarned.has(host) &&
        ((host as Props).modal === false || host.hasAttribute('modal')) &&
        linkOf(host)
      ) {
        modalWarned.add(host)
        console.warn(
          'Base UI: The `modal` prop is not supported on nested menus. It will be ignored.',
        )
      }
      return { filter: filterOf(host) }
    },
    // The five unmount a submenu with the popup it is in: its element stays here, so it unmounts with it.
    bind(_element, instance, { host, refresh }) {
      const parent = host.localName === SUBMENU_ROOT ? parentMenu(host) : undefined
      if (parentOf(host)?.localName === FILTER_PROVIDER) refreshers.set(host, refresh)
      const stop = parent?.watch((tracker) => {
        if (!(parent.view(tracker).state as Props).mounted)
          (awakeApi(instance) as Props | undefined)?.actions.unmount()
      })
      return () => {
        refreshers.delete(host)
        stop?.()
      }
    },
  },
  trigger,
  popup: named_(),
  list: named_(),
  item: item(),
  linkItem: item(true),
  checkboxItem: checkbox,
  radioItem,
  submenuTrigger: { options: (host) => ({ key: keyed(host), filterGroup: groupKey(host) }) },
  checkboxItemIndicator: indicator(CHECKBOXES),
  radioItemIndicator: indicator(RADIOS),
  group: group(false),
  radioGroup: group(true),
  groupLabel,
}
