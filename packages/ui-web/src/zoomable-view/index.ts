import {
  getZoomableViewInstructionsText,
  getZoomableViewValueText,
  zoomableViewPrimitive,
  zoomableViewTags,
} from '@hamur/ui-dom/zoomable-view'
import { changeEvents } from '../internals/events'
import { authorLabels } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText, keepAuthored } from '../internals/text'

export type {
  ZoomableViewDirection,
  ZoomableViewLabels,
  ZoomableViewOffset,
  ZoomableViewWheelZoom,
  ZoomableViewZoomChangeEventDetails,
  ZoomableViewPanChangeEventDetails,
  ZoomableViewZoomChangeReason as ZoomableViewZoomChangeEventReason,
  ZoomableViewPanChangeReason as ZoomableViewPanChangeEventReason,
} from '@hamur/ui-core'
export type { ZoomableViewActions as ZoomableViewRootActions } from '@hamur/ui-dom/zoomable-view'

const ROOT = `${ELEMENT_PREFIX}-zoomable-view`
const REGIONS = [`${ROOT}-instructions`, `${ROOT}-status`]

/** Adds the instructions and the status region, unless the server template holds them. */
const addRegions = (host: HTMLElement) => {
  const added = REGIONS.filter((tag) => !host.querySelector(`:scope > ${tag}`)).map((tag) =>
    host.ownerDocument.createElement(tag),
  )
  host.append(...added)
  return () => {
    for (const element of added) element.remove()
  }
}

const viewport: PartHooks = {
  options(host) {
    const labelledBy = authorLabels(host)['aria-labelledby']
    return labelledBy ? { 'aria-labelledby': labelledBy } : {}
  },
  attrs(attrs, _, target) {
    const label = authorLabels(target)['aria-label']
    return label ? { ...attrs, 'aria-label': label } : attrs
  },
}

const imageOf = ({ children: [first, second] }: HTMLElement) =>
  first?.localName === 'img' && !second ? (first as HTMLElement) : null

/** An `<img>` that is all the element holds is the Content itself, as `render` in the five. */
const content: PartHooks = {
  rebind: true,
  options: (host) => ({ image: imageOf(host) }),
  target: (host) => imageOf(host) ?? host,
  bind(element, _, { host, refresh }) {
    const observer = new MutationObserver(refresh)
    observer.observe(host, { childList: true })
    if (element !== host) host.style.display = 'contents'
    return () => {
      observer.disconnect()
      if (element !== host) host.style.removeProperty('display')
    }
  },
}

const parts: Elements<typeof zoomableViewPrimitive, typeof zoomableViewTags> = defineParts(
  zoomableViewPrimitive,
  zoomableViewTags,
  {
    parts: {
      root: {
        options: (host) => changeEvents(host, ['zoom', 'pan']),
        bind: (_, __, { host }) => addRegions(host),
      },
      viewport,
      content,
      zoomIn: keepAuthored({}, 'aria-label'),
      zoomOut: keepAuthored({}, 'aria-label'),
      reset: keepAuthored({}, 'aria-label'),
      pan: keepAuthored({}, 'aria-label'),
      value: fallbackText(({ state, options }) => getZoomableViewValueText(state, options)),
      instructions: {
        bind(element, instance) {
          return instance.watch((tracker) => {
            const { state, options } = instance.view(tracker)
            const text = getZoomableViewInstructionsText(state, options)
            if (element.textContent !== text) element.textContent = text
          })
        },
      },
    },
  },
)

/**
 * A picture or any box that is zoomed and panned in place: `<hamur-zoomable-view>` around its
 * `<hamur-zoomable-view-viewport>` and buttons. It adds its instructions and status region as its
 * last children.
 */
export const ZoomableView = {
  Root: parts.Root,
  Viewport: parts.Viewport,
  Content: parts.Content,
  ZoomIn: parts.ZoomIn,
  ZoomOut: parts.ZoomOut,
  Reset: parts.Reset,
  Pan: parts.Pan,
  Value: parts.Value,
}
