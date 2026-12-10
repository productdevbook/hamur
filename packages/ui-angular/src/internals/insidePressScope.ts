import { InjectionToken, inject, untracked } from '@angular/core'
import type { Signal } from '@angular/core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import { useEffectOn } from './effects'

/**
 * A root's link to the root above it. React delivers an event from portaled content to the popups
 * above it in the component tree, so their dismiss logic sees that the press was inside (in a
 * closed shadow root that is their only signal of it). The DOM does not, so each root keeps its
 * popup's capture handlers here and a portal hands the presses inside it to the roots above.
 */
export interface InsidePressScope {
  readonly parent: InsidePressScope | null
  floating?: Record<string, (event: any) => void> | undefined
}
export const INSIDE_PRESS_SCOPE = new InjectionToken<InsidePressScope>('BaseUiInsidePressScope')

export const insidePressScopeProvider = {
  provide: INSIDE_PRESS_SCOPE,
  useFactory: (): InsidePressScope => ({
    parent: inject(INSIDE_PRESS_SCOPE, { optional: true, skipSelf: true }),
  }),
}

/**
 * Hands the presses inside a portal to the popups of the roots above the portal's own root (call it
 * in the portal's injection context). Covers everything portaled there, a backdrop included, not
 * only the popup.
 */
export function usePortalBubbling(portalNode: Signal<HTMLElement | null>) {
  const scope = inject(INSIDE_PRESS_SCOPE, { optional: true })
  useEffectOn(
    () => [portalNode()],
    () => {
      const node = untracked(portalNode)
      if (!node || !scope?.parent) {
        return undefined
      }
      return mergeCleanups(
        ...DISMISS_CAPTURE_KEYS.map((key) =>
          addEventListener(
            node,
            DISMISS_CAPTURE_EVENT_TYPES[key],
            (event) => {
              for (let above = scope.parent; above; above = above.parent) {
                above.floating?.[key]?.(event)
              }
            },
            true,
          ),
        ),
      )
    },
  )
}
