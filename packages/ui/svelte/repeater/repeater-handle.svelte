<script lang="ts">
  import { Repeater as RepeaterPrimitive } from '@hamur/ui-svelte/repeater'
  import type { RepeaterHandleProps } from '@hamur/ui-svelte/repeater'
  import { repeaterHandleClassName } from '../../styles/repeater.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    ...restProps,
  }: RepeaterHandleProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<RepeaterPrimitive.Handle
  bind:ref
  data-slot="repeater-handle"
  class={cn(buttonVariants({ variant, size }), repeaterHandleClassName, className)}
  {...restProps}
/>
