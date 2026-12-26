<script lang="ts">
  import { Repeater as RepeaterPrimitive } from '@hamur/ui-svelte/repeater'
  import type { RepeaterUndoProps } from '@hamur/ui-svelte/repeater'
  import { repeaterUndoClassName } from '../../styles/repeater.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps,
  }: RepeaterUndoProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<RepeaterPrimitive.Undo
  bind:ref
  data-slot="repeater-undo"
  class={cn(buttonVariants({ variant, size }), repeaterUndoClassName, className)}
  {...restProps}
/>
