<script lang="ts">
  import { Carousel } from '../../../src/carousel'
</script>

<!-- The slides' names, the tab panels and the pages appear once the slides register after mount. -->
<Carousel.Root aria-label="Featured" defaultValue={1} autoplay defaultPlaying={false}>
  <Carousel.AutoplayControl />
  <Carousel.Previous />
  <Carousel.Next />
  <Carousel.Viewport renderBeforeHydration>
    <Carousel.Slide>One</Carousel.Slide>
    <Carousel.Slide>Two</Carousel.Slide>
    <Carousel.Slide>Three</Carousel.Slide>
  </Carousel.Viewport>
  <Carousel.TabList>
    {#snippet children(pages)}
      {#each pages as page (page.index)}
        <Carousel.Tab page={page.index} />
      {/each}
    {/snippet}
  </Carousel.TabList>
  <Carousel.Value />
</Carousel.Root>
<p>after</p>
