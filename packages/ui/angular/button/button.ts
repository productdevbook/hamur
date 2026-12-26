import { Directive, ElementRef, computed, inject, input } from '@angular/core'
import { Button as ButtonPrimitive } from '@hamur/ui-angular/button'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

/**
 * `<button uiButton variant="outline">`. On a part that has its own `data-slot`
 * (`<button uiDialogTrigger uiButton>`), the part's slot stays, as with React's `render`.
 */
@Directive({
  selector: '[uiButton]',
  hostDirectives: [
    {
      directive: ButtonPrimitive,
      inputs: [
        'disabled',
        'focusableWhenDisabled',
        'nativeButton',
        'className',
        'styleFn',
        'clickAction',
        'onActionError',
      ],
    },
  ],
  host: {
    '[attr.data-slot]': 'slot',
    '[class]': 'computedClass()',
  },
})
class Button {
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.getAttribute('data-slot') ?? 'button'
  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

export { Button, buttonVariants }
