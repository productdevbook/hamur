<script lang="ts" module>
  import { switchClassName, switchThumbClassName } from '../../styles/switch.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Switch as SwitchPrimitive, type SwitchRootProps } from '@hamur/ui-svelte/switch'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    size = 'default',
    ...restProps
  }: SwitchRootProps & { class?: ClassValue; size?: 'sm' | 'default' } = $props()
</script>

<SwitchPrimitive.Root
  bind:ref
  data-slot="switch"
  data-size={size}
  class={cn(switchClassName, className)}
  {...restProps}
>
  <SwitchPrimitive.Thumb data-slot="switch-thumb" class={switchThumbClassName} />
</SwitchPrimitive.Root>
