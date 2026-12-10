import { Directive, computed, inject, input } from '@angular/core'
import {
  CurrencyInputInput as CurrencyInputInputPrimitive,
  CurrencyInputRoot as CurrencyInputRootPrimitive,
  CurrencyInputSymbol as CurrencyInputSymbolPrimitive,
} from '@hamur/ui-angular/currency-input'
import {
  currencyInputClassName,
  currencyInputInputClassName,
  currencyInputSymbolClassName,
} from '../../styles/currency-input.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiCurrencyInput]',
  hostDirectives: [
    {
      directive: CurrencyInputRootPrimitive,
      inputs: [
        'currency',
        'locale',
        'format',
        'currencyPlacement',
        'value',
        'defaultValue',
        'min',
        'max',
        'formatOnBlur',
        'fixedDecimalEntry',
        'name',
        'form',
        'required',
        'disabled',
        'readOnly',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueCommitted', 'valueInvalid'],
    },
  ],
  host: { 'data-slot': 'currency-input', '[class]': 'computedClass()' },
})
class CurrencyInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(currencyInputClassName, this.userClass()))
}

@Directive({
  selector: '[uiCurrencyInputInput]',
  hostDirectives: [
    {
      directive: CurrencyInputInputPrimitive,
      inputs: [
        'id',
        'type',
        'inputMode',
        'autoComplete',
        'autoCorrect',
        'spellCheck',
        'value',
        'defaultValue',
        'name',
        'required',
        'disabled',
        'min',
        'max',
        'step',
        'pattern',
        'minLength',
        'maxLength',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'currency-input-input', '[class]': 'computedClass()' },
})
class CurrencyInputInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(currencyInputInputClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiCurrencyInputSymbol]',
  exportAs: 'uiCurrencyInputSymbol',
  hostDirectives: [{ directive: CurrencyInputSymbolPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'currency-input-symbol', '[class]': 'computedClass()' },
})
class CurrencyInputSymbol {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly base = inject(CurrencyInputSymbolPrimitive)
  readonly symbol = this.base.symbol
  readonly side = this.base.side

  protected readonly computedClass = computed(() =>
    cn(currencyInputSymbolClassName, this.userClass()),
  )
}

export { CurrencyInput, CurrencyInputInput, CurrencyInputSymbol }
