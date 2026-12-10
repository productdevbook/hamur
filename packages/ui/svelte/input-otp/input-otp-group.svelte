<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { inputOtpGroupClassName } from '../../styles/input-otp.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div
  bind:this={ref}
  data-slot="input-otp-group"
  class={cn(inputOtpGroupClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
