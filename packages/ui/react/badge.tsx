import { mergeProps } from '@hamur/ui-react/merge-props'
import { useRender } from '@hamur/ui-react/use-render'
import type { VariantProps } from 'class-variance-authority'
import { badgeVariants } from '../styles/badge.ts'
import { cn } from '../styles/utils.ts'

function Badge({
  className,
  variant = 'default',
  render,
  ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: 'span',
    props: mergeProps<'span'>(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: 'badge',
      variant,
    },
  })
}

export { Badge, badgeVariants }
