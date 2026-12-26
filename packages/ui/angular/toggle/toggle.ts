import { Directive, computed, input } from '@angular/core'
import { Toggle as TogglePrimitive } from '@hamur/ui-angular/toggle'
import type { VariantProps } from 'class-variance-authority'
import { toggleVariants } from '../../styles/toggle.ts'
import { cn } from '../../styles/utils.ts'

type ToggleVariants = VariantProps<typeof toggleVariants>
type ClassValue = Parameters<typeof cn>[number]

/**
 * `<button uiToggle variant="outline" aria-label="Bold">`: the Base UI toggle. `ToggleGroupItem`
 * extends it and changes its slot, its classes and the variant it styles with.
 */
@Directive({
  selector: '[uiToggle]',
  hostDirectives: [
    {
      directive: TogglePrimitive,
      inputs: [
        'pressed',
        'defaultPressed',
        'disabled',
        'value',
        'nativeButton',
        'className',
        'styleFn',
        'pressedChangeAction',
        'onActionError',
      ],
      outputs: ['pressedChange'],
    },
  ],
  host: { '[attr.data-slot]': 'slot', '[class]': 'computedClass()' },
})
class Toggle {
  readonly variant = input<ToggleVariants['variant']>('default')
  readonly size = input<ToggleVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'toggle'
  /** The classes of a part that extends this one, before the variant's. */
  protected readonly partClass: ClassValue = undefined
  /** The variant and size the classes use; a part that extends this one can take others. */
  protected readonly variants = computed<ToggleVariants>(() => ({
    variant: this.variant(),
    size: this.size(),
  }))
  protected readonly computedClass = computed(() =>
    cn(this.partClass, toggleVariants(this.variants()), this.userClass()),
  )
}

export { Toggle, toggleVariants }
