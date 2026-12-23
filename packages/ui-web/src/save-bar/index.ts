import { STICKY_CSS } from '@hamur/ui-core'
import type { SaveBarActions } from '@hamur/ui-core'
import { saveBarPrimitive, saveBarTags } from '@hamur/ui-dom/save-bar'
import { SERVER } from '@hamur/ui-dom/server-base'
import { changeEvents } from '../internals/events'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts, instanceOf } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { styleBefore } from '../internals/style'

type ActionsRef = { current: SaveBarActions | null } | undefined

const actionsRefs = new WeakMap<Element, ActionsRef>()
function giveActions(host: Element) {
  const ref = actionsRefs.get(host)
  const api = instanceOf(host)?.api as unknown as SaveBarActions | undefined
  if (!ref || !api) return
  const { save, discard, check, commit, isDirty } = api
  ref.current = { save, discard, check, commit, isDirty }
}

const adopting = new WeakMap<Element, boolean>()
// Read before the parts bind: only a server-rendered Bar arrives hidden.
const isAdopting = (host: Element) => {
  let value = adopting.get(host)
  if (value === undefined) {
    value = SERVER || host.querySelector(`${ELEMENT_PREFIX}-save-bar-bar[data-hidden]`) !== null
    adopting.set(host, value)
  }
  return value
}

const parts: Elements<typeof saveBarPrimitive, typeof saveBarTags> = defineParts(
  saveBarPrimitive,
  saveBarTags,
  {
    parts: {
      root: {
        options: (host) => ({ ...changeEvents(host, ['dirty']), hydrating: isAdopting(host) }),
        bind: (_, _instance, { host, refresh }) => {
          const given = Object.getOwnPropertyDescriptor(host, 'actionsRef')
          if (given) {
            // Set before the element upgraded: it hides the accessor.
            delete (host as { actionsRef?: ActionsRef }).actionsRef
            actionsRefs.set(host, given.value)
          }
          giveActions(host)
          if (SERVER || !adopting.get(host)) return
          setTimeout(() => {
            adopting.set(host, false)
            refresh()
          })
        },
      },
      bar: { bind: (element, _instance, { host }) => styleBefore(element, host, STICKY_CSS) },
    },
  },
)

Object.defineProperty(parts.Root.prototype, 'actionsRef', {
  configurable: true,
  enumerable: true,
  get(this: Element) {
    return actionsRefs.get(this)
  },
  set(this: Element, value: ActionsRef) {
    actionsRefs.set(this, value)
    giveActions(this)
  },
})

/**
 * Tracks the forms of a page and offers to save or discard their changes: `<hamur-save-bar>` around
 * a `<hamur-save-bar-bar>` and, beside it, a `<hamur-save-bar-status>`. The Save and Discard
 * elements each wrap your `<button>`.
 */
export const SaveBar = {
  Root: parts.Root,
  Bar: parts.Bar,
  Status: parts.Status,
  Save: parts.Save,
  Discard: parts.Discard,
}
