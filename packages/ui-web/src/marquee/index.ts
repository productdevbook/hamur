import { MARQUEE_CSS } from '@hamur/ui-core'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import { getMarqueeCopies, marqueePrimitive, marqueeTags } from '@hamur/ui-dom/marquee'
import type { MarqueeApi } from '@hamur/ui-dom/marquee'
import { afterCommit } from '../internals/commit'
import { isRtl } from '../internals/field'
import { defineParts } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

const LTR = { rtl: false }
const RTL = { rtl: true }
const CSP = `${ELEMENT_PREFIX}-csp-provider`

type CSPElement = HTMLElement & { nonce?: string; disableStyleElements?: boolean }

/** Each copy of a Content and its index, 1 to n; the original is 0. */
const copies = new WeakMap<Element, number>()

const parts = defineParts(marqueePrimitive, marqueeTags, {
  parts: {
    root: {
      options: (host) => ({ renderer: isRtl(host) ? RTL : LTR }),
      // The motion's `<style>` just before the root, as the five render it, unless the closest
      // `<hamur-csp-provider>` disables style elements; the controller syncs after each commit.
      bind(element, instance, { host }) {
        const csp = host.closest(CSP) as CSPElement | null
        const before = element.previousElementSibling
        const adopted =
          before?.localName === 'style' && before.textContent === MARQUEE_CSS ? before : null
        const style = adopted ?? element.ownerDocument.createElement('style')
        if (!adopted && !csp?.disableStyleElements) {
          if (csp?.nonce) style.setAttribute('nonce', csp.nonce)
          style.textContent = MARQUEE_CSS
          element.before(style)
        }
        const stop = afterCommit(element, instance, () => (instance.api as MarqueeApi).sync())
        return () => {
          stop()
          style.remove()
        }
      },
    },
    playControl: {
      options: (host) => ({ text: getClipboardTriggerText(host.firstElementChild ?? host) }),
    },
    // The original renders its copies after it, each a clone of it.
    content: {
      options: (host) => ({ index: copies.get(host) ?? 0 }),
      bind(element, instance) {
        if (copies.has(element)) return undefined
        const made: Element[] = []
        const stop = instance.watch((tracker) => {
          const view = instance.view(tracker)
          const count = getMarqueeCopies(view.state as never, view.options as never) as number
          while (made.length > count) made.pop()!.remove()
          while (made.length < count) {
            const copy = element.cloneNode(true) as Element
            copies.set(copy, made.length + 1)
            ;(made.at(-1) ?? element).after(copy)
            made.push(copy)
          }
        })
        return () => {
          stop()
          for (const copy of made) copy.remove()
        }
      },
    },
  },
})

/** Content that scrolls on its own, in a loop, with a control that stops it: `<hamur-marquee>` and its parts. */
export const Marquee = {
  Root: parts.Root,
  PlayControl: parts.PlayControl,
  Viewport: parts.Viewport,
  Content: parts.Content,
}
