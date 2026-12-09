import { Directive, computed, input } from '@angular/core'
import { Separator as SeparatorPrimitive } from '@hamur/ui-angular/separator'
import { separatorClassName } from '../../styles/separator.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiSeparator orientation="vertical">`: the Base UI separator, extended rather than used as
 * a host directive so a part that is a Separator (`ItemSeparator`, `ButtonGroupSeparator`) can
 * extend it and change its slot, its classes and the default of `orientation`.
 */
@Directive({
  selector: '[uiSeparator]',
  host: { '[attr.data-slot]': 'slot', '[class]': 'computedClass()' },
})
class Separator extends SeparatorPrimitive {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot: string = 'separator'
  /** The classes of a part that extends this one, between the separator's and `class`. */
  protected readonly partClass: ClassValue = undefined
  protected readonly computedClass = computed(() =>
    cn(separatorClassName, this.partClass, this.userClass()),
  )
}

export { Separator }
