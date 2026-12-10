import { ElementRef, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { ATTRS, useHostProps } from './hostProps'
import type { ClassNameInput, StyleInput } from './hostProps'
import { tokenOf } from './primitive'
import { injectPopupPart } from './primitive-popup'

type State = { orientation: 'horizontal' | 'vertical' }

/** A list's Separator: the `separator` slot of the root of `primitive` it is in, a plain element outside one. */
export function injectListSeparator(
  owner: {
    readonly state: Signal<State>
    readonly className: () => ClassNameInput<State>
    readonly styleFn: () => StyleInput<State>
  },
  primitive: Primitive,
) {
  const root = inject(tokenOf(primitive), { optional: true })
  if (!root) {
    useHostProps({
      owner,
      selector:
        (owner.constructor as { ɵdir?: { selectors?: string[][] } }).ɵdir?.selectors?.map(
          (selector) => selector[1]!,
        ) ?? [],
      element: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      state: owner.state,
      className: owner.className,
      style: owner.styleFn,
      props: () => [{ role: 'presentation' }, ATTRS],
    })
  }
  return injectPopupPart(primitive, 'separator', owner, { root })
}
