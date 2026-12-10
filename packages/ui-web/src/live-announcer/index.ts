import { liveAnnouncerPrimitive, liveAnnouncerTags } from '@hamur/ui-dom/live-announcer'
import { defineParts } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

export { announce } from '@hamur/ui-dom'

export type { AnnounceOptions, LiveAnnouncerPoliteness } from '@hamur/ui-core'

const REGIONS = ['polite', 'assertive'].map((part) => `${ELEMENT_PREFIX}-live-announcer-${part}`)

/**
 * `<hamur-live-announcer>`: a visually hidden element holding only its polite and assertive live
 * regions (a server template's are kept), which `announce()` writes its messages into.
 */
export const LiveAnnouncer = defineParts(liveAnnouncerPrimitive, liveAnnouncerTags, {
  parts: {
    root: {
      bind(element) {
        const regions = REGIONS.map(
          (name) =>
            element.querySelector(`:scope > ${name}`) ?? element.ownerDocument.createElement(name),
        )
        for (const child of Array.from(element.childNodes))
          if (!regions.includes(child as Element)) child.remove()
        element.append(...regions.filter((region) => !region.isConnected))
      },
    },
  },
}).Root
