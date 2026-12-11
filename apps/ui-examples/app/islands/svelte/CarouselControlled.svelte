<script lang="ts">
  import { Carousel } from '@hamur/ui-svelte/carousel'

  const slides = [
    { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
    { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
    { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
    { title: 'Canyon', text: 'A river cut it over millions of years.' },
    { title: 'Forest', text: 'Rain on moss and old cedar.' },
  ]
  let value = $state(0)
  let reason = $state('none yet')
</script>

<div class="stack">
  <Carousel.Root
    class="carousel"
    aria-label="Places"
    {value}
    onValueChange={(next, details) => {
      value = next
      reason = details.reason
    }}
  >
    <div class="carousel-bar">
      <Carousel.Value class="carousel-value" />
      <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
      <Carousel.Next class="button button-square carousel-arrow carousel-next" />
    </div>
    <Carousel.Viewport class="carousel-viewport" tabindex={0}>
      {#each slides as slide (slide.title)}
        <Carousel.Slide class="carousel-slide">
          <p class="carousel-slide-title">{slide.title}</p>
          <p class="muted">{slide.text}</p>
        </Carousel.Slide>
      {/each}
    </Carousel.Viewport>
  </Carousel.Root>
  <div class="carousel-bar">
    <button type="button" class="button" onclick={() => (value = 0)}>First</button>
    <button type="button" class="button" onclick={() => (value = slides.length - 1)}>Last</button>
  </div>
  <p class="muted">Value {value} · {reason}</p>
</div>
