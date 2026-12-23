import { Directive, computed, input } from '@angular/core'
import type { Signal } from '@angular/core'
import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { injectListSeparator } from '../internals/listSeparator'

export interface ComboboxSeparatorState {
  orientation: 'horizontal' | 'vertical'
}

/**
 * A visual separator between items. Apply to a `div`: the `separator` slot of the combobox it is
 * in, a plain element outside one.
 */
@Directive({
  selector:
    '[hamurComboboxSeparator], [hamurAutocompleteSeparator], [hamurMentionInputSeparator], [hamurTokenFieldSeparator], [hamurSpotlightSeparator], [hamurPhoneInputSeparator]',
  exportAs:
    'hamurComboboxSeparator, hamurAutocompleteSeparator, hamurMentionInputSeparator, hamurTokenFieldSeparator, hamurSpotlightSeparator, hamurPhoneInputSeparator',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.role]': "part.attr('role') ?? 'presentation'",
    '[attr.data-orientation]': "part.attr('data-orientation') ?? orientation()",
  },
})
export class ComboboxSeparator {
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal')
  readonly className = input<ClassNameInput<ComboboxSeparatorState>>(undefined)
  readonly styleFn = input<StyleInput<ComboboxSeparatorState>>(undefined)
  readonly state: Signal<ComboboxSeparatorState> = computed(() => ({
    orientation: this.orientation(),
  }))
  protected readonly part = injectListSeparator(this, comboboxPrimitive)
}
