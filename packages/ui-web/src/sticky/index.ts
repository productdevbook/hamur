import { STICKY_CSS } from '@hamur/ui-core'
import { stickyPrimitive, stickyTags } from '@hamur/ui-dom/sticky'
import { changeEvents } from '../internals/events'
import { defineParts } from '../internals/primitive'
import { styleBefore } from '../internals/style'

/** An element its CSS pins to an edge, stacked with the others there: `<hamur-sticky>`. */
export const Sticky = defineParts(stickyPrimitive, stickyTags, {
  parts: {
    root: {
      options: (host) => changeEvents(host, ['stuck', 'revealed']),
      bind: (element, _instance, { host }) => styleBefore(element, host, STICKY_CSS),
    },
  },
}).Root
