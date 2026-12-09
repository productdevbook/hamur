<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Clipboard as ClipboardPrimitive,
    type ClipboardTriggerProps,
  } from '@hamur/ui-svelte/clipboard'
  import { clipboardTriggerClassName } from '../../styles/clipboard.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon',
    ...restProps
  }: ClipboardTriggerProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<ClipboardPrimitive.Trigger
  bind:ref
  data-slot="clipboard-trigger"
  class={cn(buttonVariants({ variant, size }), clipboardTriggerClassName, className)}
  {...restProps}
/>
