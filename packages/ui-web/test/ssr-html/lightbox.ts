import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  getLightboxRenderedItems,
  getLightboxValueText,
  lightboxPrimitive,
  lightboxTags,
  lightboxTree,
  parseLightboxRenderedItems,
} from '@hamur/ui-dom/lightbox'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/lightbox/index'

const ROOT = lightboxPrimitive as unknown as Primitive

/**
 * The tree of `lightboxTree`: two Triggers, then the Portal (the Backdrop and the Popup in place)
 * with its controls, the Viewport's Slides of the items it keeps, each with its Image, and two
 * Thumbnails. The Value's text is written in the template, as the five render it.
 */
function lightbox(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags: Record<string, string> = { root: '', ...lightboxTags }
  const ITEMS = (lightboxTree.root.props as { items: unknown[] }).items
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ROOT), 'keep-mounted'],
    properties: (props) => ({
      [names('root')]: { ...authoredOf(ROOT, props).properties, items: ITEMS },
    }),
    markup({ keepMounted, inPlace, ...props }) {
      const instance = serverInstance(ROOT, { ...props, items: ITEMS })
      const at = partOf(instance, names, tags)
      const view = instance.view(undefined)
      const image = (index: number) =>
        `<${names('image')} index="${index}"><img ${attributesOf(instance, 'image', { index })}></${names('image')}>`
      const slides = parseLightboxRenderedItems(
        getLightboxRenderedItems(view.state as never, view.options as never),
      )
        .map((index) => at('slide', { index }, image(index)))
        .join('')
      const popup = at(
        'popup',
        {},
        at('title', {}, 'Photos') +
          at('close', {}, 'Close') +
          at('previous', {}) +
          at('next', {}) +
          at('value', {}, getLightboxValueText(view.state as never, view.options as never)) +
          at('zoomIn', {}) +
          at('zoomOut', {}) +
          at('viewport', {}, slides) +
          at(
            'thumbnails',
            {},
            at('thumbnail', { index: 0 }, 'A') + at('thumbnail', { index: 1 }, 'B'),
          ),
      )
      const backdropAndPopup = at('backdrop', {}) + popup
      const placed = inPlace
        ? backdropAndPopup
        : element(
            names('portal'),
            tags.portal,
            attributesOf(instance, 'portal'),
            backdropAndPopup,
            keepMounted ? 'keep-mounted' : '',
          )
      const root = names('root')
      const html = `<${root} ${authoredOf(ROOT, props).attributes}>${
        at('trigger', { index: 0 }, 'A') + at('trigger', { index: 1 }, 'B') + placed
      }</${root}>`
      instance.destroy()
      return html
    },
  }
}

export const lightboxBuilders = (): Record<string, WebBuilder> => ({ lightbox: lightbox() })
