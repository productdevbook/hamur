import { getSectionNavPrehydrationScript } from '@hamur/ui-dom'
import { sectionNavPrimitive } from '@hamur/ui-dom/section-nav'
import type { SectionNavOptions } from '@hamur/ui-dom/section-nav'
import { usePlacedIndicator } from '../internals/prehydration'
import { derived, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** The server cannot measure the Link: the script places the Indicator before the client does. */
export function injectSectionNavIndicator(owner: { renderBeforeHydration(): boolean }): PartHooks {
  const scroll = derived(
    injectRoot(sectionNavPrimitive),
    (instance, tracker) =>
      (instance.view(tracker).options as unknown as SectionNavOptions).scrollActiveIntoView,
  )
  return usePlacedIndicator(
    () => getSectionNavPrehydrationScript({ scrollActiveIntoView: scroll().value }),
    () => owner.renderBeforeHydration(),
  )
}
