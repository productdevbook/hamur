<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Toolbar as ToolbarPrimitive,
    type ToolbarButtonProps,
  } from '@hamur/ui-svelte/toolbar'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  // Buttons take the button item's `buttonVariants`, ghost at size sm by default.
  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'sm',
    ...restProps
  }: ToolbarButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<ToolbarPrimitive.Button
  bind:ref
  data-slot="toolbar-button"
  class={cn(buttonVariants({ variant, size }), className)}
  {...restProps}
/>
