<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SaveBar as SaveBarPrimitive, type SaveBarDiscardProps } from '@hamur/ui-svelte/save-bar'
  import { saveBarDiscardClassName } from '../../styles/save-bar.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: SaveBarDiscardProps & { ref?: HTMLButtonElement | null; class?: ClassValue } & ButtonVariants = $props()
</script>

<SaveBarPrimitive.Discard
  bind:ref
  data-slot="save-bar-discard"
  class={cn(buttonVariants({ variant, size }), saveBarDiscardClassName, className)}
  {...restProps}
/>
