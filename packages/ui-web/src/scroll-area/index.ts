import { DISABLE_SCROLLBAR_CLASS_NAME, DISABLE_SCROLLBAR_CSS } from '@hamur/ui-core'
import { scrollAreaPrimitive, scrollAreaTags } from '@hamur/ui-dom/scroll-area'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { defineParts } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

const LTR = { rtl: false }
const RTL = { rtl: true }
const CSP = `${ELEMENT_PREFIX}-csp-provider`
const SCROLLBAR = `${ELEMENT_PREFIX}-scroll-area-scrollbar`
const PROVIDER = `${ELEMENT_PREFIX}-direction-provider`

type CSPElement = HTMLElement & { nonce?: string; disableStyleElements?: boolean }

const parts = defineParts(scrollAreaPrimitive, scrollAreaTags, {
  parts: {
    // The root's id names its viewport's and scrollbars' `data-id`.
    root: {
      options: (host) => ({ rootId: host.id || keyOf(host), renderer: isRtl(host) ? RTL : LTR }),
      // The `<style>` that hides the native scrollbars, before the root as the five render it, and
      // the direction of the closest `<hamur-direction-provider>`, followed while it changes.
      bind(_, __, { host, refresh }) {
        const provider = host.closest(PROVIDER)
        const observer = new MutationObserver(refresh)
        if (provider)
          observer.observe(provider, { attributes: true, attributeFilter: ['direction'] })
        const csp = host.closest(CSP) as CSPElement | null
        const server = host.previousElementSibling
        // The server template's own `<style>` is kept rather than written twice.
        const adopted =
          server?.localName === 'style' && server.textContent === DISABLE_SCROLLBAR_CSS
            ? server
            : null
        const style = adopted ?? host.ownerDocument.createElement('style')
        if (!adopted) {
          if (csp?.nonce) style.setAttribute('nonce', csp.nonce)
          style.textContent = DISABLE_SCROLLBAR_CSS
          if (!csp?.disableStyleElements) host.before(style)
        }
        return () => {
          observer.disconnect()
          style.remove()
        }
      },
    },
    viewport: {
      bind(element) {
        if (element.classList.contains(DISABLE_SCROLLBAR_CLASS_NAME)) return undefined
        element.classList.add(DISABLE_SCROLLBAR_CLASS_NAME)
        return () => element.classList.remove(DISABLE_SCROLLBAR_CLASS_NAME)
      },
    },
    // A thumb takes its scrollbar's orientation.
    thumb: {
      options: (host) => ({
        orientation:
          (host.parentElement?.closest(SCROLLBAR) as { orientation?: string } | null)
            ?.orientation ?? 'vertical',
      }),
    },
  },
})

/** A native scroll container with custom scrollbars: `<hamur-scroll-area>` and its parts. */
export const ScrollArea = {
  Root: parts.Root,
  Viewport: parts.Viewport,
  Content: parts.Content,
  Scrollbar: parts.Scrollbar,
  Thumb: parts.Thumb,
  Corner: parts.Corner,
}
