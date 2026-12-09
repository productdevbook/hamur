import {
  accordionItemPrimitive,
  accordionItemTags,
  accordionPrimitive,
  accordionTags,
  getAccordionPanelAnimationOverride,
} from '@hamur/ui-dom/accordion'
import { instanceOf, keyOf, provideInstance } from '../internals/composite'
import { defineParts } from '../internals/primitive'

type ItemElement = HTMLElement & {
  value?: unknown
  onOpenChange?: ((open: boolean, details: unknown) => void) | undefined
}

// The root is defined first: an item reads its root's instance when it upgrades.
const root = defineParts(accordionPrimitive, accordionTags, {
  parts: { root: { bind: (_, instance, { host }) => provideInstance(host, instance) } },
})

const item = defineParts(accordionItemPrimitive, accordionItemTags, {
  parts: {
    // Its root's instance, a generated `value` when the author gives none, and `onOpenChange` as
    // an `openchange` event too, as a controlled key's change is.
    root: {
      options: (host) => {
        const own = host as ItemElement
        return {
          root: instanceOf(host, 'accordion'),
          value: own.value ?? keyOf(host),
          onOpenChange(open: boolean, details: unknown) {
            own.onOpenChange?.(open, details)
            host.dispatchEvent(
              new CustomEvent('openchange', { detail: { value: open, details }, composed: true }),
            )
          },
        }
      },
    },
    // A new `id` on the author's `<button>` binds the trigger again, so the panel is labelled by it.
    trigger: {
      rebind: true,
      options: (host) => ({ id: host.firstElementChild?.id }),
      bind(element, _, { refresh }) {
        const observer = new MutationObserver(refresh)
        observer.observe(element, { attributes: true, attributeFilter: ['id'] })
        return () => observer.disconnect()
      },
    },
    // The five render an `<h3>`.
    header: { attrs: (attrs) => ({ role: 'heading', 'aria-level': '3', ...attrs }) },
    // `animation-name: none` after the author's style while an open must not replay its keyframes.
    panel: {
      attrs: (attrs, instance) =>
        getAccordionPanelAnimationOverride(instance)
          ? { ...attrs, style: `${attrs.style ?? ''};animation-name:none` }
          : attrs,
    },
  },
})

/** A set of collapsible panels with headings: `<hamur-accordion>` around `<hamur-accordion-item>`s. */
export const Accordion = {
  Root: root.Root,
  Item: item.Root,
  Header: item.Header,
  Trigger: item.Trigger,
  Panel: item.Panel,
}
