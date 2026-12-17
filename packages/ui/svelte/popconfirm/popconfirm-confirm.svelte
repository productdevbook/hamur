<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmConfirmProps,
  } from '@hamur/ui-svelte/popconfirm'
  import { popconfirmConfirmClassName } from '../../styles/popconfirm.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps
  }: PopconfirmConfirmProps & {
    class?: ClassValue
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  } = $props()
</script>

<PopconfirmPrimitive.Confirm
  bind:ref
  data-slot="popconfirm-confirm"
  class={cn(buttonVariants({ variant, size }), popconfirmConfirmClassName, className)}
  {...restProps}
/>
