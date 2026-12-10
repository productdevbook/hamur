import { Directive, computed, inject, input } from '@angular/core'
import {
  MaskedInputGuide as MaskedInputGuidePrimitive,
  MaskedInputInput as MaskedInputInputPrimitive,
  MaskedInputRoot as MaskedInputRootPrimitive,
} from '@hamur/ui-angular/masked-input'
import {
  maskedInputClassName,
  maskedInputGuideClassName,
  maskedInputInputClassName,
} from '../../styles/masked-input.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiMaskedInput]',
  hostDirectives: [
    {
      directive: MaskedInputRootPrimitive,
      inputs: [
        'mask',
        'tokens',
        'value',
        'defaultValue',
        'normalizeValue',
        'overwrite',
        'formatOnBlur',
        'placeholderChar',
        'formValue',
        'name',
        'form',
        'required',
        'disabled',
        'readOnly',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueComplete', 'valueInvalid'],
    },
  ],
  host: { 'data-slot': 'masked-input', '[class]': 'computedClass()' },
})
class MaskedInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(maskedInputClassName, this.userClass()))
}

@Directive({
  selector: '[uiMaskedInputInput]',
  hostDirectives: [
    {
      directive: MaskedInputInputPrimitive,
      inputs: [
        'id',
        'type',
        'inputMode',
        'autoCapitalize',
        'autoCorrect',
        'spellCheck',
        'value',
        'defaultValue',
        'name',
        'required',
        'disabled',
        'pattern',
        'minLength',
        'maxLength',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'masked-input-input', '[class]': 'computedClass()' },
})
class MaskedInputInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(maskedInputInputClassName, this.userClass()))
}

@Directive({
  selector: '[uiMaskedInputGuide]',
  exportAs: 'uiMaskedInputGuide',
  hostDirectives: [{ directive: MaskedInputGuidePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'masked-input-guide', '[class]': 'computedClass()' },
})
class MaskedInputGuide {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly guide = inject(MaskedInputGuidePrimitive)
  readonly typed = this.guide.typed
  readonly remaining = this.guide.remaining

  protected readonly computedClass = computed(() => cn(maskedInputGuideClassName, this.userClass()))
}

export { MaskedInput, MaskedInputGuide, MaskedInputInput }
