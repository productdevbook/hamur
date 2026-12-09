import { Directive, computed, input } from '@angular/core'
import { Input as InputPrimitive } from '@hamur/ui-angular/input'
import { inputClassName } from '../../styles/input.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<input uiInput type="email">`: the Base UI Input. `InputGroupInput` extends it and changes its
 * slot and classes.
 */
@Directive({
  selector: '[uiInput]',
  hostDirectives: [
    {
      directive: InputPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'disabled',
        'id',
        'name',
        'autoFocus',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { '[attr.data-slot]': 'slot', '[class]': 'computedClass()' },
})
class Input {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'input'
  /** The classes of a part that extends this one, between the input's and `class`. */
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(inputClassName, this.partClass, this.userClass()),
  )
}

export { Input }
