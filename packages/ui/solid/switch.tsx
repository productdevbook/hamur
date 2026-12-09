import { omit } from 'solid-js'
import { Switch as SwitchPrimitive } from '@hamur/ui-solid/switch'
import type { SwitchRootProps } from '@hamur/ui-solid/switch'
import { switchClassName, switchThumbClassName } from '../styles/switch.ts'
import { cn } from '../styles/utils.ts'

function Switch(
  props: SwitchRootProps & {
    size?: 'sm' | 'default'
  },
) {
  const rest = omit(props, 'class', 'size')
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={props.size ?? 'default'}
      class={cn(switchClassName, props.class)}
      {...rest}
    >
      <SwitchPrimitive.Thumb data-slot="switch-thumb" class={switchThumbClassName} />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
