import { STICKY_CSS } from '@hamur/ui-core'
import type { SaveBarActions } from '@hamur/ui-core'
import { saveBarPrimitive, saveBarTags } from '@hamur/ui-dom/save-bar'
import { SERVER } from '@hamur/ui-dom/server-base'
import { changeEvents } from '../internals/events'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { styleBefore } from '../internals/style'

type Actionable = HTMLElement & { actionsRef?: { current: SaveBarActions | null } }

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
        bind: (_, instance, { host, refresh }) => {
          const { save, discard, check, commit, isDirty } =
            instance.api as unknown as SaveBarActions
          const ref = (host as Actionable).actionsRef
          if (ref) ref.current = { save, discard, check, commit, isDirty }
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
