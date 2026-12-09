import { Directive, computed, input } from '@angular/core'
import { textareaClassName } from '../../styles/textarea.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<textarea uiTextarea>`. `InputGroupTextarea` extends it and changes its slot and classes. */
@Directive({
  selector: '[uiTextarea]',
  host: { '[attr.data-slot]': 'slot', '[class]': 'computedClass()' },
})
class Textarea {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'textarea'
  /** The classes of a part that extends this one, between the textarea's and `class`. */
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(textareaClassName, this.partClass, this.userClass()),
  )
}

export { Textarea }
