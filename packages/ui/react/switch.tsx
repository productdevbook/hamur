'use client'

import { Switch as SwitchPrimitive } from '@hamur/ui-react/switch'
import { switchClassName, switchThumbClassName } from '../styles/switch.ts'
import { cn } from '../styles/utils.ts'

function Switch({
  className,
  size = 'default',
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: 'sm' | 'default'
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(switchClassName, className)}
      {...props}
    >
      <SwitchPrimitive.Thumb data-slot="switch-thumb" className={switchThumbClassName} />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
