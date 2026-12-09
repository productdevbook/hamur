import { Directive, computed, input } from '@angular/core'
import { FocusTrap as FocusTrapPrimitive } from '@hamur/ui-angular/focus-trap'
import { focusTrapClassName } from '../../styles/focus-trap.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: Base UI's component ID as slug (docs/design/log/focus-trap.md, decision 54), over
// `@hamur/ui-angular/focus-trap` with every input and output passed through.

/** `<div uiFocusTrap [active]="open" (activeChange)="open = $event.active">` around the region. */
@Directive({
  selector: '[uiFocusTrap]',
  hostDirectives: [
    {
      directive: FocusTrapPrimitive,
      inputs: [
        'active',
        'defaultActive',
        'modal',
        'inside',
        'initialFocus',
        'finalFocus',
        'className',
        'styleFn',
      ],
      outputs: ['activeChange'],
    },
  ],
  host: { 'data-slot': 'focus-trap', '[class]': 'computedClass()' },
})
class FocusTrap {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(focusTrapClassName, this.userClass()))
}

export { FocusTrap }
