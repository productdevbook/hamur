import { animatedImagePrimitive, animatedImageTags } from '@hamur/ui-dom/animated-image'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { keyOf } from '../internals/composite'
import { changeEvents } from '../internals/events'
import { defineParts } from '../internals/primitive'

function write(element: Element, attrs: Record<string, string | undefined>) {
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== undefined && element.getAttribute(name) !== value) {
      element.setAttribute(name, value)
    }
  }
}

/**
 * The `<picture>` around the author's `<img>` and the `<source>` before it: native elements, since a
 * custom element between them would take the `<img>` out of the picture's source selection.
 */
function bindPicture(image: HTMLElement, instance: AnyInstance, stillSrc: string | null) {
  let picture = image.parentElement!
  if (!stillSrc) {
    picture.querySelector(':scope > source[data-slot]')?.remove()
    return undefined
  }
  if (picture.localName !== 'picture') {
    picture = image.ownerDocument.createElement('picture')
    image.before(picture)
    picture.append(image)
  }
  write(picture, instance.part('picture' as never).evaluate({} as never).attrs)
  const source =
    picture.querySelector(':scope > source') ?? image.ownerDocument.createElement('source')
  const handle = instance.part('source' as never)
  return instance.watch((tracker) => {
    const { present, attrs } = handle.evaluate({ stillSrc } as never, tracker)
    if (!present) {
      source.remove()
      return
    }
    write(source, attrs)
    if (source.parentNode !== picture) image.before(source)
  })
}

const parts = defineParts(animatedImagePrimitive, animatedImageTags, {
  native: ['picture', 'source'],
  parts: {
    playControl: {
      options: (host) => ({
        key: keyOf(host),
        text: getClipboardTriggerText(host.firstElementChild ?? host),
      }),
    },
    // Its loading status is a `loadingstatuschange` event.
    image: {
      rebind: true,
      options: (host) => changeEvents(host, ['loadingStatus']),
      target: (host) => host.querySelector('img'),
      bind: (element, instance, { host }) =>
        bindPicture(element, instance, host.getAttribute('still-src')),
    },
    // The author writes no canvas: `<hamur-animated-image-still>` holds the one the part adds.
    still: {
      target(host) {
        host.style.display = 'contents'
        return (
          host.querySelector('canvas') ??
          host.appendChild(host.ownerDocument.createElement('canvas'))
        )
      },
    },
  },
})

/**
 * An animated image with a control that stops it: `<hamur-animated-image>` and its parts. The
 * Image wraps your `<img>` and takes `src`, `still-src`, `src-set` and `sizes`.
 */
export const AnimatedImage = {
  Root: parts.Root,
  PlayControl: parts.PlayControl,
  Image: parts.Image,
  Still: parts.Still,
}
