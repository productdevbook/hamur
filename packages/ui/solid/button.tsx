import { omit } from 'solid-js'
import { Button as ButtonPrimitive } from '@hamur/ui-solid/button'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../styles/button.ts'
import { cn } from '../styles/utils.ts'

function Button(props: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ButtonPrimitive
      data-slot="button"
      class={cn(
        buttonVariants({
          variant: props.variant ?? 'default',
          size: props.size ?? 'default',
          class: props.class,
        }),
      )}
      {...rest}
    />
  )
}

export { Button, buttonVariants }
