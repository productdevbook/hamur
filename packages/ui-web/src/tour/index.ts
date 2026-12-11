import { awakeApi } from '@hamur/ui-core/primitive/index'
import {
  createTourHandle,
  TourHandle,
  tourPrimitive,
  tourTags,
  tourText,
} from '@hamur/ui-dom/tour-primitive'
import type { TourOptions, TourRuntime, TourTextSlot } from '@hamur/ui-dom/tour-primitive'
import { afterCommit } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'
import { hasChildren } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** The text a part shows when the author wrote none: the step's progress or the button's label. */
const texted = (name: TourTextSlot): PartHooks => ({
  bind(element, instance) {
    if (hasChildren(element)) return undefined
    const stop = instance.watch((tracker) => {
      const view = instance.view(tracker)
      const next = tourText(name, view.state as never, view.options as TourOptions)
      if (element.textContent !== next) element.textContent = next
    })
    // The parts stay between opens: a text left behind would read as the author's at the next bind.
    return () => {
      stop()
      element.textContent = ''
    }
  },
})

/** A guided sequence of steps, each anchored to an element of the page: `<hamur-tour>` and its parts. */
export const Tour: PopupEntry<
  typeof tourPrimitive,
  typeof tourTags,
  typeof TourHandle,
  typeof createTourHandle
> = {
  ...definePopup(tourPrimitive, tourTags, {
    parts: {
      root: {
        options: (host) => changeEvents(host, ['step']),
        // The runtime places the step after each commit of the root.
        bind: (_, instance, { host }) =>
          afterCommit(host, instance, () =>
            (awakeApi(instance) as TourRuntime | undefined)?.commit(),
          ),
      },
      progress: texted('progress'),
      previous: texted('previous'),
      next: texted('next'),
      skip: texted('skip'),
      close: texted('close'),
    },
  }),
  Handle: TourHandle,
  createHandle: createTourHandle,
}

export { TourHandle, createTourHandle }
