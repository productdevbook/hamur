import {
  createFloatingPanelHandle,
  FloatingPanelHandle,
  floatingPanelPrimitive,
  floatingPanelTags,
} from '@hamur/ui-dom/floating-panel'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import { keyOf } from '../internals/composite'
import { changeEvents } from '../internals/events'
import { textAttribute } from '../internals/own-parts'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'
import type { PartHooks } from '../internals/primitive'

const positionAttribute = { options: textAttribute('position') } satisfies PartHooks

/** A toggle's key and the text of its children outside `aria-hidden` ones, which name it when it has no label. */
const toggle: PartHooks = {
  options: (host) => ({
    key: keyOf(host),
    text: getClipboardTriggerText(host.firstElementChild ?? host),
  }),
}

/** A non-modal panel the user moves, resizes, maximizes and minimizes: `<hamur-floating-panel>` and its parts. */
export const FloatingPanel: PopupEntry<
  typeof floatingPanelPrimitive,
  typeof floatingPanelTags,
  typeof FloatingPanelHandle,
  typeof createFloatingPanelHandle
> = {
  ...definePopup(floatingPanelPrimitive, floatingPanelTags, {
    parts: {
      root: {
        options: (host) => changeEvents(host, ['position', 'size', 'stage']),
      },
      resizeHandle: positionAttribute,
      maximize: toggle,
      minimize: toggle,
    },
  }),
  Handle: FloatingPanelHandle,
  createHandle: createFloatingPanelHandle,
}

export { FloatingPanelHandle, createFloatingPanelHandle }
