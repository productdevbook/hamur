import { getCarouselValueText } from '@hamur/ui-core'
import { carouselPrimitive, carouselTags, getCarouselStateModel } from '@hamur/ui-dom/carousel'
import type { CarouselApi } from '@hamur/ui-dom/carousel'
import { afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { authorLabels } from '../internals/labels'
import { isRtl } from '../internals/field'
import { defineParts, hasChildren } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'

const LTR = { rtl: false }
const RTL = { rtl: true }

/** A control named by its button's children when it has some. */
const control: PartHooks = {
  options: (host) => ({ hasChildren: hasChildren(host.firstElementChild ?? host) }),
}

const parts = defineParts(carouselPrimitive, carouselTags, {
  parts: {
    root: {
      options: (host) => ({ ...authorLabels(host), renderer: isRtl(host) ? RTL : LTR }),
      // The controller aligns, rotates and checks after each commit of the root.
      bind: (element, instance) =>
        afterCommit(element, instance, () => (instance.api as CarouselApi).sync()),
    },
    slide: { options: (host) => ({ ...authorLabels(host), key: keyOf(host) }) },
    tabList: { options: authorLabels },
    previous: control,
    next: control,
    autoplayControl: control,
    tab: control,
    // The page as text, unless the author wrote the value's content.
    value: {
      bind(element, instance) {
        if (hasChildren(element)) return undefined
        return instance.watch((tracker) => {
          const view = instance.view(tracker)
          const { labels, page, pageCount } = getCarouselStateModel(
            view.state as never,
            view.options as never,
          )
          const next = getCarouselValueText(labels, page, pageCount)
          if (element.textContent !== next) element.textContent = next
        })
      },
    },
  },
})

/** Slides a user scrolls through, one page at a time: `<hamur-carousel>` and its parts. */
export const Carousel: Pick<
  Elements<typeof carouselPrimitive, typeof carouselTags>,
  | 'Root'
  | 'Viewport'
  | 'Slide'
  | 'Previous'
  | 'Next'
  | 'AutoplayControl'
  | 'TabList'
  | 'Tab'
  | 'Value'
> = {
  Root: parts.Root,
  Viewport: parts.Viewport,
  Slide: parts.Slide,
  Previous: parts.Previous,
  Next: parts.Next,
  AutoplayControl: parts.AutoplayControl,
  TabList: parts.TabList,
  Tab: parts.Tab,
  Value: parts.Value,
}
