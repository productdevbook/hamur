<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Sticky } from '@hamur/ui-svelte/sticky'
  import { play } from './_play'
</script>

{#snippet headerElement({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <header {...props}>{@render children?.()}</header>
{/snippet}

<div
  class="sticky-frame sticky-frame-small"
  role="region"
  aria-label="Small height example"
  tabindex="0"
>
  <Sticky class="sticky-bar sticky-short" render={headerElement} {...play('Sticky')}>
    <strong>Bakery</strong>
  </Sticky>
  <Sticky class="sticky-notice" {...play('Sticky')}>
    We close early this week. Orders placed after noon are baked the next morning, and the counter opens at eight on Saturday. Ring the bell at the side door for pickups.
  </Sticky>
  <div class="sticky-section">
    <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
    <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
    <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
    <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
    <p class="sticky-text">Buns are best the day they are made.</p>
    <p class="sticky-text">Flour comes from a mill two towns away.</p>
    <p class="sticky-text">Seeds are roasted before they go into the crumb.</p>
    <p class="sticky-text">A crust that sings as it cools is a good sign.</p>
  </div>
</div>
