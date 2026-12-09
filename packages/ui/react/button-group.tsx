import type * as React from 'react'
import { mergeProps } from '@hamur/ui-react/merge-props'
import { useRender } from '@hamur/ui-react/use-render'
import type { VariantProps } from 'class-variance-authority'
import {
  buttonGroupSeparatorClassName,
  buttonGroupTextClassName,
  buttonGroupVariants,
} from '../styles/button-group.ts'
import { cn } from '../styles/utils.ts'
import { Separator } from './separator.tsx'

function ButtonGroup({
  className,
  orientation,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof buttonGroupVariants>) {
  return (
    <div
      role="group"
      data-slot="button-group"
      data-orientation={orientation}
      className={cn(buttonGroupVariants({ orientation }), className)}
      {...props}
    />
  )
}

function ButtonGroupText({ className, render, ...props }: useRender.ComponentProps<'div'>) {
  return useRender({
    defaultTagName: 'div',
    props: mergeProps<'div'>(
      {
        className: cn(buttonGroupTextClassName, className),
      },
      props,
    ),
    render,
    state: {
      slot: 'button-group-text',
    },
  })
}

function ButtonGroupSeparator({
  className,
  orientation = 'vertical',
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="button-group-separator"
      orientation={orientation}
      className={cn(buttonGroupSeparatorClassName, className)}
      {...props}
    />
  )
}

export { ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants }
