import { ElementRef, effect, inject } from '@angular/core'
import { getSectionNavIndicatorRenderState } from '@hamur/ui-core'
import { getSectionNavPrehydrationScript } from '@hamur/ui-dom'
import { sectionNavPrimitive } from '@hamur/ui-dom/section-nav'
import type { SectionNavOptions, SectionNavView } from '@hamur/ui-dom/section-nav'
import { derived, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { usePrehydrationScript } from '../internals/prehydration'
import { injectSsrState } from '../internals/ssr'

/** The server cannot measure the Link: the script places the Indicator before the client does. */
export function injectSectionNavIndicator(owner: { renderBeforeHydration(): boolean }): PartHooks {
  const root = injectRoot(sectionNavPrimitive)
  const scroll = derived(
    root,
    (instance, tracker) =>
      (instance.view(tracker).options as unknown as SectionNavOptions).scrollActiveIntoView,
  )
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ssr = injectSsrState()
  if (ssr.server) {
    usePrehydrationScript(
      host,
      () => getSectionNavPrehydrationScript({ scrollActiveIntoView: scroll().value }),
      () => owner.renderBeforeHydration(),
    )
    return {}
  }
  const style = derived(root, (instance, tracker) => {
    const { indicator } = instance.view(tracker).state as unknown as SectionNavView
    return getSectionNavIndicatorRenderState(indicator.geometry).style
  })
  let isPlacedByScript = false
  // The render that hydrates keeps the server's script.
  effect(() => {
    const script = host.parentNode && ssr.takeServerScript(host.parentNode)
    if (!script) return
    isPlacedByScript = true
    host.after(script)
  })
  return {
    // What the script wrote reads as the author's style, which would win over the part's.
    style: () =>
      isPlacedByScript ? (style().value as Record<string, string> | undefined) : undefined,
  }
}
