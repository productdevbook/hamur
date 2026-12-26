<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Log as LogPrimitive, type LogJumpToEndProps } from '@hamur/ui-svelte/log'
  import { logJumpToEndClassName } from '../../styles/log.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps,
  }: LogJumpToEndProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<LogPrimitive.JumpToEnd
  bind:ref
  data-slot="log-jump-to-end"
  class={cn(buttonVariants({ variant, size }), logJumpToEndClassName, className)}
  {...restProps}
/>
