<script lang="ts">
  import { Repeater as RepeaterPrimitive } from '@hamur/ui-svelte/repeater'
  import type { RepeaterMoveButtonProps } from '@hamur/ui-svelte/repeater'
  import { repeaterMoveButtonClassName } from '../../styles/repeater.ts'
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
  }: RepeaterMoveButtonProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<RepeaterPrimitive.MoveButton
  bind:ref
  data-slot="repeater-move-button"
  class={cn(buttonVariants({ variant, size }), repeaterMoveButtonClassName, className)}
  {...restProps}
/>
