import { omit } from 'solid-js'
import { Toggle as TogglePrimitive } from '@hamur/ui-solid/toggle'
import type { ToggleProps } from '@hamur/ui-solid/toggle'
import type { VariantProps } from 'class-variance-authority'
import { toggleVariants } from '../styles/toggle.ts'
import { cn } from '../styles/utils.ts'

function Toggle(props: ToggleProps & VariantProps<typeof toggleVariants>) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <TogglePrimitive
      data-slot="toggle"
      class={cn(
        toggleVariants({
          variant: props.variant ?? 'default',
          size: props.size ?? 'default',
          class: props.class,
        }),
      )}
      {...rest}
    />
  )
}

export { Toggle, toggleVariants }
