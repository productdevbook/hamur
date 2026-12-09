<script lang="ts" module>
  import { getContext, setContext } from 'svelte'
  import type { VariantProps } from 'class-variance-authority'
  import type { toggleVariants } from '../toggle'

  // The group's variant, size and spacing reach its items for their classes (as in shadcn); the
  // context holds props only, no state.
  export type ToggleGroupContext = VariantProps<typeof toggleVariants> & {
    spacing?: number
    orientation?: 'horizontal' | 'vertical'
  }

  const key = Symbol('toggle-group')

  const defaults: ToggleGroupContext = {
    size: 'default',
    variant: 'default',
    spacing: 2,
    orientation: 'horizontal',
  }

  export function getToggleGroupContext(): ToggleGroupContext {
    return getContext<ToggleGroupContext | undefined>(key) ?? defaults
  }

  function setToggleGroupContext(context: ToggleGroupContext) {
    setContext(key, context)
  }
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ToggleGroup as ToggleGroupPrimitive,
    type ToggleGroupProps,
  } from '@hamur/ui-svelte/toggle-group'
  import { toggleGroupClassName } from '../../styles/toggle-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    variant,
    size,
    spacing = 2,
    orientation = 'horizontal',
    ...restProps
  }: ToggleGroupProps & { class?: ClassValue } & ToggleGroupContext = $props()

  setToggleGroupContext({
    get variant() {
      return variant
    },
    get size() {
      return size
    },
    get spacing() {
      return spacing
    },
    get orientation() {
      return orientation
    },
  })
</script>

<ToggleGroupPrimitive
  bind:ref
  data-slot="toggle-group"
  data-variant={variant}
  data-size={size}
  data-spacing={spacing}
  {orientation}
  style="--gap: {spacing}"
  class={cn(toggleGroupClassName, className)}
  {...restProps}
/>
