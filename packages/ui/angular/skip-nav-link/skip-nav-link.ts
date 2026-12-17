import { Directive, computed, input } from '@angular/core'
import { SkipNavLink as SkipNavLinkPrimitive } from '@hamur/ui-angular/skip-nav-link'
import { skipNavLinkClassName } from '../../styles/skip-nav-link.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<a uiSkipNavLink>Skip to main content</a>`, `targetId` being `main-content` unless bound. */
@Directive({
  selector: '[uiSkipNavLink]',
  hostDirectives: [
    { directive: SkipNavLinkPrimitive, inputs: ['targetId', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'skip-nav-link', '[class]': 'computedClass()' },
})
class SkipNavLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(skipNavLinkClassName, this.userClass()))
}

export { SkipNavLink }
