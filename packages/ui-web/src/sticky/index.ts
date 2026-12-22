import { STICKY_CSS } from '@hamur/ui-core'
import { stickyPrimitive, stickyTags } from '@hamur/ui-dom/sticky'
import { changeEvents } from '../internals/events'
import { defineParts } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

const CSP = `${ELEMENT_PREFIX}-csp-provider`

type CSPElement = HTMLElement & { nonce?: string; disableStyleElements?: boolean }

/** An element its CSS pins to an edge, stacked with the others there: `<hamur-sticky>`. */
export const Sticky = defineParts(stickyPrimitive, stickyTags, {
  parts: {
    root: {
      options: (host) => changeEvents(host, ['stuck', 'revealed']),
      // The focus rule just before the element, so in its document or shadow root.
      bind(element, _instance, { host }) {
        const csp = host.closest(CSP) as CSPElement | null
        const before = element.previousElementSibling
        const adopted =
          before?.localName === 'style' && before.textContent === STICKY_CSS ? before : null
        const style = adopted ?? element.ownerDocument.createElement('style')
        if (!adopted && !csp?.disableStyleElements) {
          if (csp?.nonce) style.setAttribute('nonce', csp.nonce)
          style.textContent = STICKY_CSS
          element.before(style)
        }
        return () => style.remove()
      },
    },
  },
}).Root
