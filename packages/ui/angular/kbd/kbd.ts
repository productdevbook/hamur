import { Directive, computed, input } from '@angular/core'
import { kbdClassName, kbdGroupClassName } from '../../styles/kbd.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<kbd uiKbd>`. */
@Directive({
  selector: '[uiKbd]',
  host: { 'data-slot': 'kbd', '[class]': 'computedClass()' },
})
class Kbd {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(kbdClassName, this.userClass()))
}

/** `<kbd uiKbdGroup>`: shadcn renders the group as a `<kbd>` too. */
@Directive({
  selector: '[uiKbdGroup]',
  host: { 'data-slot': 'kbd-group', '[class]': 'computedClass()' },
})
class KbdGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(kbdGroupClassName, this.userClass()))
}

export { Kbd, KbdGroup }
