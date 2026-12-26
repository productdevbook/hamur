<script lang="ts">
  import { Repeater as RepeaterPrimitive } from '@hamur/ui-svelte/repeater'
  import type { RepeaterRemoveProps } from '@hamur/ui-svelte/repeater'
  import { repeaterRemoveClassName } from '../../styles/repeater.ts'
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
  }: RepeaterRemoveProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<RepeaterPrimitive.Remove
  bind:ref
  data-slot="repeater-remove"
  class={cn(buttonVariants({ variant, size }), repeaterRemoveClassName, className)}
  {...restProps}
/>
