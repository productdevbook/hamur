<script lang="ts" module>
  import type { ComponentProps } from 'svelte'
  import type { HTMLAnchorAttributes } from 'svelte/elements'
  import { Button } from '../button'

  // React's `Pick<ButtonProps, 'size'> & ComponentProps<'a'>`: the Button's props reach the <a>.
  export type PaginationLinkProps = HTMLAnchorAttributes &
    ComponentProps<typeof Button> & { isActive?: boolean }
</script>

<script lang="ts">
  import { cn } from '../../styles/utils.ts'

  // The link is a Button rendered as an <a>; the Button merges its handlers with the ones given
  // here and hands every attribute to the <a>.
  let {
    ref = $bindable(null),
    class: className,
    isActive,
    size = 'icon',
    children,
    ...restProps
  }: PaginationLinkProps = $props()
</script>

<Button
  bind:ref
  {...restProps}
  variant={isActive ? 'outline' : 'ghost'}
  {size}
  class={cn(className)}
  nativeButton={false}
>
  {#snippet render(props)}
    <a
      {...props}
      aria-current={isActive ? 'page' : undefined}
      data-slot="pagination-link"
      data-active={isActive}
    >
      {@render props.children?.()}
    </a>
  {/snippet}
  {@render children?.()}
</Button>
