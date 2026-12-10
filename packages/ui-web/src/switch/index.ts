import { focusRootOnPress, switchPrimitive, switchTags } from '@hamur/ui-dom/switch'
import { defineControl } from '../internals/form'
import { listen } from '../internals/primitive'

const parts = defineControl(switchPrimitive, switchTags, {
  parts: { root: { bind: (root) => listen(root, 'mousedown', (e) => focusRootOnPress(root, e)) } },
})

/** A control that indicates whether a setting is on or off: `<hamur-switch>` and its thumb. */
export const Switch = { Root: parts.Root, Thumb: parts.Thumb }
