import { Directive, computed, inject, input, numberAttribute } from '@angular/core'
import { ToggleGroup as ToggleGroupPrimitive } from '@hamur/ui-angular/toggle-group'
import type { VariantProps } from 'class-variance-authority'
import { toggleGroupClassName, toggleGroupItemClassName } from '../../styles/toggle-group.ts'
import { cn } from '../../styles/utils.ts'
import { Toggle, type toggleVariants } from '../toggle/toggle.ts'

type ToggleVariants = VariantProps<typeof toggleVariants>
type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiToggleGroup variant="outline" [spacing]="0">`: the Base UI group. Its items read its
 * variant, size and spacing from it (React's context holds the same props, no state).
 */
@Directive({
  selector: '[uiToggleGroup]',
  hostDirectives: [
    {
      directive: ToggleGroupPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'disabled',
        'orientation',
        'loopFocus',
        'multiple',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: {
    'data-slot': 'toggle-group',
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '[attr.data-spacing]': 'spacing()',
    '[style.--gap]': 'spacing()',
    '[class]': 'computedClass()',
  },
})
class ToggleGroup {
  readonly variant = input<ToggleVariants['variant']>(undefined)
  readonly size = input<ToggleVariants['size']>(undefined)
  readonly spacing = input(2, { transform: numberAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toggleGroupClassName, this.userClass()))
}

/**
 * `<button uiToggleGroupItem value="left">`: the Toggle item inside a group, styled with the
 * group's variant and size where the group has them. Outside a group it reads React's context
 * defaults (`default`, `default`, spacing 2).
 */
@Directive({
  selector: '[uiToggleGroupItem]',
  host: {
    '[attr.data-variant]': 'variants().variant',
    '[attr.data-size]': 'variants().size',
    '[attr.data-spacing]': 'group?.spacing() ?? 2',
  },
})
class ToggleGroupItem extends Toggle {
  protected readonly group = inject(ToggleGroup, { optional: true })

  protected override readonly slot = 'toggle-group-item'
  protected override readonly partClass = toggleGroupItemClassName
  protected override readonly variants = computed<ToggleVariants>(() => ({
    variant: (this.group ? this.group.variant() : 'default') || this.variant(),
    size: (this.group ? this.group.size() : 'default') || this.size(),
  }))
}

export { ToggleGroup, ToggleGroupItem }
