<script lang="ts">
  import { Carousel } from '@hamur/ui-svelte/carousel'
  import { play } from '../play'

  const slides = [
    { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
    { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
    { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
    { title: 'Canyon', text: 'A river cut it over millions of years.' },
    { title: 'Forest', text: 'Rain on moss and old cedar.' },
  ]
</script>

<Carousel.Root class="carousel" aria-label="Places" {...play('Root')}>
  <div class="carousel-bar">
    <Carousel.Value class="carousel-value" {...play('Value')} />
    <Carousel.Previous
      class="button button-square carousel-arrow carousel-prev"
      {...play('Previous')}
    />
    <Carousel.Next class="button button-square carousel-arrow carousel-next" {...play('Next')} />
  </div>
  <Carousel.Viewport class="carousel-viewport" tabindex="0" {...play('Viewport')}>
    {#each slides as slide (slide.title)}
      <Carousel.Slide class="carousel-slide" {...play('Slide')}>
        <p class="carousel-slide-title">{slide.title}</p>
        <p class="muted">{slide.text}</p>
      </Carousel.Slide>
    {/each}
  </Carousel.Viewport>
  <Carousel.TabList class="carousel-tabs" {...play('TabList')}>
    {#snippet children(pages)}
      {#each pages as page (page.index)}
        <Carousel.Tab page={page.index} class="carousel-tab" {...play('Tab')} />
      {/each}
    {/snippet}
  </Carousel.TabList>
</Carousel.Root>
