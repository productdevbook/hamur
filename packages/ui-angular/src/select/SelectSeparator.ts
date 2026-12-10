import { Directive, computed, input } from '@angular/core'
import type { Signal } from '@angular/core'
import { selectPrimitive } from '@hamur/ui-dom/select'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { injectListSeparator } from '../internals/listSeparator'

export interface SelectSeparatorState {
  orientation: 'horizontal' | 'vertical'
}

/**
 * A visual separator between items. Apply to a `div`: the `separator` slot of the Select it is in,
 * a plain element outside one.
 */
@Directive({
  selector: '[hamurSelectSeparator]',
  exportAs: 'hamurSelectSeparator',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.role]': "part.attr('role') ?? 'presentation'",
    '[attr.data-orientation]': "part.attr('data-orientation') ?? orientation()",
  },
})
export class SelectSeparator {
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal')
  readonly className = input<ClassNameInput<SelectSeparatorState>>(undefined)
  readonly styleFn = input<StyleInput<SelectSeparatorState>>(undefined)
  readonly state: Signal<SelectSeparatorState> = computed(() => ({
    orientation: this.orientation(),
  }))
  protected readonly part = injectListSeparator(this, selectPrimitive)
}
