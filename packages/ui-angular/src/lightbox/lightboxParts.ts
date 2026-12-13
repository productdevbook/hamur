import { ElementRef, computed, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import {
  getLightboxRenderedItems,
  getLightboxValueText,
  lightboxPrimitive,
  parseLightboxRenderedItems,
} from '@hamur/ui-dom/lightbox'
import { useContent } from '../internals/content'
import { injectModel } from '../internals/instanceModel'
import { derived, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** The indexes of the items the Viewport keeps, for the template's `@for`. */
export function injectLightboxWindow(): Signal<readonly number[]> {
  const key = derived(injectRoot(lightboxPrimitive), (instance, tracker) => {
    const { state, options } = instance.view(tracker)
    return getLightboxRenderedItems(state as never, options as never)
  })
  return computed(() => parseLightboxRenderedItems(key().value))
}

/** The position as text ("2 of 5"), unless the template gives the Value content of its own. */
export function injectLightboxValue(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = injectModel(injectRoot(lightboxPrimitive), (state, options) =>
    getLightboxValueText(state, options),
  )
  let own: boolean | undefined
  useContent(
    host,
    () => text().value,
    () => !(own ??= host.childNodes.length > 0),
  )
  return {}
}
