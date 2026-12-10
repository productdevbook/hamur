<script lang="ts">
  import { Badge } from '../../../svelte/badge'
  import { BreadcrumbLink } from '../../../svelte/breadcrumb'
  import { ButtonGroupText } from '../../../svelte/button-group'
  import { Item } from '../../../svelte/item'

  // Each part given a `render` snippet, as a consumer writes it: spread the props, then the content.
  let { part }: { part: 'badge' | 'breadcrumb-link' | 'item' | 'button-group-text' } = $props()
</script>

{#if part === 'badge'}
  <Badge variant="outline">
    {#snippet render(props)}
      <a {...props} href="#inbox">{@render props.children?.()}</a>
    {/snippet}
    Inbox
  </Badge>
{:else if part === 'breadcrumb-link'}
  <BreadcrumbLink>
    {#snippet render(props)}
      <button {...props} type="button">{@render props.children?.()}</button>
    {/snippet}
    Home
  </BreadcrumbLink>
{:else if part === 'item'}
  <Item variant="outline">
    {#snippet render(props)}
      <a {...props} href="#profile">{@render props.children?.()}</a>
    {/snippet}
  </Item>
{:else}
  <ButtonGroupText>
    {#snippet render(props)}
      <label {...props} for="url">{@render props.children?.()}</label>
    {/snippet}
    https://
  </ButtonGroupText>
{/if}
