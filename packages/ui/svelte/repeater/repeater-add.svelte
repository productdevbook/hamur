<script lang="ts">
  import { Repeater as RepeaterPrimitive } from '@hamur/ui-svelte/repeater'
  import type { RepeaterAddProps } from '@hamur/ui-svelte/repeater'
  import { repeaterAddClassName } from '../../styles/repeater.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps,
  }: RepeaterAddProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<RepeaterPrimitive.Add
  bind:ref
  data-slot="repeater-add"
  class={cn(buttonVariants({ variant, size }), repeaterAddClassName, className)}
  {...restProps}
/>
