<script lang="ts" module>
  import type { VariantProps } from 'class-variance-authority'
  import { toggleVariants } from '../../styles/toggle.ts'

  export { toggleVariants }
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toggle as TogglePrimitive, type ToggleProps } from '@hamur/ui-svelte/toggle'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'default',
    ...restProps
  }: ToggleProps & {
    class?: ClassValue
    variant?: VariantProps<typeof toggleVariants>['variant']
    size?: VariantProps<typeof toggleVariants>['size']
  } = $props()
</script>

<TogglePrimitive
  bind:ref
  data-slot="toggle"
  class={cn(toggleVariants({ variant, size }), className)}
  {...restProps}
/>
