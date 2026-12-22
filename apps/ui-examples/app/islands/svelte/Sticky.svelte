<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Sticky } from '@hamur/ui-svelte/sticky'
  import { play } from './_play'
</script>

{#snippet headerElement({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <header {...props}>{@render children?.()}</header>
{/snippet}

<div class="sticky-frame" role="region" aria-label="Sticky header example" tabindex="0">
  <p class="sticky-intro">Scroll this frame: the header takes a shadow once it is stuck.</p>
  <Sticky class="sticky-bar" render={headerElement} {...play('Sticky')}>
    <strong>Bakery</strong>
    <nav class="sticky-nav" aria-label="Example site">
      <a href="#sticky-hero-today">Today</a>
      <a href="#sticky-hero-visit">Visit</a>
    </nav>
  </Sticky>
  <section class="sticky-section" aria-labelledby="sticky-hero-today">
    <h3 id="sticky-hero-today">Today</h3>
    <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
    <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
    <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
    <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
    <p class="sticky-text">Buns are best the day they are made.</p>
    <a href="#sticky-hero-visit">Plan a visit</a>
  </section>
  <section class="sticky-section" aria-labelledby="sticky-hero-visit">
    <h3 id="sticky-hero-visit">Visit</h3>
    <p class="sticky-text">Flour comes from a mill two towns away.</p>
    <p class="sticky-text">Seeds are roasted before they go into the crumb.</p>
    <p class="sticky-text">A crust that sings as it cools is a good sign.</p>
    <p class="sticky-text">Leftover bread becomes crumbs, never waste.</p>
    <p class="sticky-text">The oven is warmest just after the first batch.</p>
    <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
  </section>
</div>
