import { Directive, inject, input } from '@angular/core'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { injectPopupPortal } from '../internals/primitive-popup'
import { createRoot, tokenOf } from '../internals/primitive'

/**
 * Renders its content in a `div` appended to `container` (`document.body` by default). Apply it to
 * an `ng-template`: `<ng-template hamurToastPortal>`. Like upstream's `FloatingPortalLite`, it
 * provides no portal context and adds no focus handling; the content is always rendered.
 */
@Directive({
  selector: 'ng-template[hamurToastPortal]',
  exportAs: 'hamurToastPortal',
})
export class ToastPortal {
  /** An element, a `{ current }` object, a function returning one, or `null`. Defaults to `document.body`. */
  readonly container = input<any>(undefined)
  readonly className = input<ClassNameInput<{}>>(undefined)
  readonly styleFn = input<StyleInput<{}>>(undefined)
  /** Extra attributes of the portal element. */
  readonly attrs = input<Record<string, any> | undefined>(undefined)
  protected readonly part = injectPopupPortal(
    toastPrimitive,
    'portal',
    this,
    inject(tokenOf(toastPrimitive), { optional: true }) ?? createRoot(toastPrimitive, 'detached'),
  )
  /** The element the content is rendered into. */
  readonly portal = this.part.portal
}
