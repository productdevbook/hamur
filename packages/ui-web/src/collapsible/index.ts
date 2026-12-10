import {
  collapsiblePrimitive,
  collapsibleTags,
  getCollapsiblePanelAnimationOverride,
} from '@hamur/ui-dom/collapsible'
import { defineParts } from '../internals/primitive'

const parts = defineParts(collapsiblePrimitive, collapsibleTags, {
  parts: {
    // `animation-name: none` after the author's style while an open must not replay its keyframes.
    panel: {
      attrs: (attrs, instance) =>
        getCollapsiblePanelAnimationOverride(instance)
          ? { ...attrs, style: `${attrs.style ?? ''};animation-name:none` }
          : attrs,
    },
  },
})

/** A panel whose contents open and close: `<hamur-collapsible>` and its parts. */
export const Collapsible = { Root: parts.Root, Trigger: parts.Trigger, Panel: parts.Panel }
