<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { inputGroupAddonVariants } from '../../styles/input-group.ts'
  import { cn } from '../../styles/utils.ts'

  // Unlike shadcn's, the addon does not focus the input when clicked: these files hold markup
  // only, no event handlers of their own. Wrap the group in a `<label>` to get the same target.
  let {
    ref = $bindable(null),
    class: className,
    align = 'inline-start',
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    align?: VariantProps<typeof inputGroupAddonVariants>['align']
  } = $props()
</script>

<div
  bind:this={ref}
  role="group"
  data-slot="input-group-addon"
  data-align={align}
  class={cn(inputGroupAddonVariants({ align }), className)}
  {...restProps}
>
  {@render children?.()}
</div>
