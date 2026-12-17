<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmCancelProps,
  } from '@hamur/ui-svelte/popconfirm'
  import { popconfirmCancelClassName } from '../../styles/popconfirm.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: PopconfirmCancelProps & {
    class?: ClassValue
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  } = $props()
</script>

<PopconfirmPrimitive.Cancel
  bind:ref
  data-slot="popconfirm-cancel"
  class={cn(buttonVariants({ variant, size }), popconfirmCancelClassName, className)}
  {...restProps}
/>
