<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import { Toolbar as ToolbarPrimitive, type ToolbarLinkProps } from '@hamur/ui-svelte/toolbar'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  // Links take the button item's `buttonVariants`, link at size sm by default.
  let {
    ref = $bindable(null),
    class: className,
    variant = 'link',
    size = 'sm',
    ...restProps
  }: ToolbarLinkProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<ToolbarPrimitive.Link
  bind:ref
  data-slot="toolbar-link"
  class={cn(buttonVariants({ variant, size }), className)}
  {...restProps}
/>
