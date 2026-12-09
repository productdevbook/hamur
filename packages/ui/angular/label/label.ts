import { Directive, computed, input } from '@angular/core'
import { labelClassName } from '../../styles/label.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<label uiLabel for="email">`. `FieldLabel` extends it with the Base UI field label and changes
 * its slot and classes, as React's renders this item.
 */
@Directive({
  selector: '[uiLabel]',
  host: { '[attr.data-slot]': 'slot', '[class]': 'computedClass()' },
})
class Label {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'label'
  /** The classes of a part that extends this one, between the label's and `class`. */
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(labelClassName, this.partClass, this.userClass()),
  )
}

export { Label }
