import { Directive, input } from '@angular/core'
import { useRender } from '@hamur/ui-angular/use-render'
import type { VariantProps } from 'class-variance-authority'
import { badgeVariants } from '../../styles/badge.ts'
import { cn } from '../../styles/utils.ts'

type BadgeVariants = VariantProps<typeof badgeVariants>
type ClassValue = Parameters<typeof cn>[number]

/**
 * `<span uiBadge variant="secondary">`. The state of `useRender` gives `data-slot` and
 * `data-variant`; React's `render={<a />}` is the element the template writes: `<a uiBadge>`.
 */
@Directive({ selector: '[uiBadge]' })
class Badge {
  readonly variant = input<BadgeVariants['variant']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  constructor() {
    useRender({
      state: () => ({ slot: 'badge', variant: this.variant() }),
      props: () => ({
        className: cn(badgeVariants({ variant: this.variant() }), this.userClass()),
      }),
    })
  }
}

export { Badge, badgeVariants }
