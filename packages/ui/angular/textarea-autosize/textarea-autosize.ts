import { Directive, computed, inject, input } from '@angular/core'
import { TextareaAutosize as TextareaAutosizePrimitive } from '@hamur/ui-angular/textarea-autosize'
import { textareaAutosizeClassName } from '../../styles/textarea-autosize.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiTextareaAutosize]',
  exportAs: 'uiTextareaAutosize',
  hostDirectives: [
    {
      directive: TextareaAutosizePrimitive,
      inputs: [
        'value',
        'defaultValue',
        'disabled',
        'id',
        'name',
        'autoFocus',
        'minRows',
        'maxRows',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'heightChange'],
    },
  ],
  host: { 'data-slot': 'textarea-autosize', '[class]': 'computedClass()' },
})
class TextareaAutosize {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly base = inject(TextareaAutosizePrimitive)

  protected readonly computedClass = computed(() => cn(textareaAutosizeClassName, this.userClass()))

  updateHeight() {
    this.base.updateHeight()
  }
}

export { TextareaAutosize }
