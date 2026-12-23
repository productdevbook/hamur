import type { Primitive } from '@hamur/ui-core/primitive/index'
import { loadingOverlayPrimitive, loadingOverlayTags } from '@hamur/ui-dom/loading-overlay'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/loading-overlay/index'

const ROOT = loadingOverlayPrimitive as unknown as Primitive

/** The tree of `loadingOverlayTree`: the Content, the Overlay and the status region, on the server. */
function loadingOverlay(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = loadingOverlayTags as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), 'keep-mounted'],
    markup({ keepMounted, ...props }) {
      const instance = serverInstance(ROOT, { ...props, hydrating: true })
      const part = (slot: string, inner = '', own: Record<string, unknown> = {}) =>
        element(
          names(slot),
          tags[slot],
          attributesOf(instance, slot, own),
          inner,
          own.keepMounted ? 'keep-mounted' : '',
        )
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        part('content', 'Saved addresses') +
          part('overlay', 'Saving', { keepMounted }) +
          part('status'),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const loadingOverlayBuilders = (): Record<string, WebBuilder> => ({
  'loading-overlay': loadingOverlay(),
})
