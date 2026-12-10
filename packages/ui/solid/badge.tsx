import { merge, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { useRender } from '@hamur/ui-solid/use-render'
import type { VariantProps } from 'class-variance-authority'
import { badgeVariants } from '../styles/badge.ts'
import { cn } from '../styles/utils.ts'

type BadgeState = { slot: string; variant: VariantProps<typeof badgeVariants>['variant'] }

function Badge(
  props: Omit<ComponentProps<'span'>, 'ref'> &
    Pick<useRender.Parameters<BadgeState, HTMLSpanElement, undefined>, 'ref' | 'render'> &
    VariantProps<typeof badgeVariants>,
) {
  const rest = omit(props, 'class', 'variant', 'render', 'ref')
  return useRender({
    defaultTagName: 'span',
    props: merge(rest, {
      get class() {
        return cn(badgeVariants({ variant: props.variant ?? 'default' }), props.class)
      },
    }),
    get render() {
      return props.render
    },
    get ref() {
      return props.ref
    },
    state: {
      slot: 'badge',
      get variant() {
        return props.variant ?? 'default'
      },
    },
  })
}

export { Badge, badgeVariants }
