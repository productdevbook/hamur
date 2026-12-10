<script lang="ts" module>
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../../styles/button.ts'

  export { buttonVariants }
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Button as ButtonPrimitive, type ButtonProps } from '@hamur/ui-svelte/button'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'default',
    ...restProps
  }: ButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
    type?: 'button' | 'submit' | 'reset'
  } = $props()
</script>

<ButtonPrimitive
  bind:ref
  data-slot="button"
  class={cn(buttonVariants({ variant, size }), className)}
  {...restProps}
/>
