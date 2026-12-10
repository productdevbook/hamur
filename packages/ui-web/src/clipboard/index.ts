import { getClipboardInputValue } from '@hamur/ui-core/clipboard'
import { clipboardPrimitive, clipboardTags } from '@hamur/ui-dom/clipboard'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { changeEvents, namedByText, ownParts } from '../internals/own-parts'

export type {
  ClipboardLabels,
  ClipboardStatus,
  ClipboardStatusChangeEventDetails,
  ClipboardStatusChangeReason,
} from '@hamur/ui-core'

const shown = new WeakSet<Element>()

/** The value's text stands in for a Value with no content of its own. */
const value: PartHooks = {
  bind(element, instance) {
    if (element.childNodes.length && !shown.has(element)) return undefined
    shown.add(element)
    return instance.watch((tracker) => {
      const next = getClipboardInputValue(
        (instance.view(tracker).options as { value: never }).value,
      )
      if (element.textContent !== next) element.textContent = next
    })
  },
}

const parts = defineParts(clipboardPrimitive, clipboardTags, {
  parts: {
    root: { ...ownParts('clipboard', [], ['status']), options: changeEvents('onStatusChange') },
    value,
    trigger: namedByText,
  },
})

/**
 * A button that copies a text, with an optional label, field and display of the text:
 * `<hamur-clipboard>` and its parts; it adds its status region as its last child.
 */
export const Clipboard = {
  Root: parts.Root,
  Label: parts.Label,
  Input: parts.Input,
  Value: parts.Value,
  Trigger: parts.Trigger,
  Indicator: parts.Indicator,
}
