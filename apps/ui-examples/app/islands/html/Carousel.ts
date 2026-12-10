import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-carousel class="carousel" aria-label="Places">
  <div class="carousel-bar">
    <hamur-carousel-value class="carousel-value"></hamur-carousel-value>
    <hamur-carousel-previous>
      <button type="button" class="button button-square carousel-arrow carousel-prev"></button>
    </hamur-carousel-previous>
    <hamur-carousel-next>
      <button type="button" class="button button-square carousel-arrow carousel-next"></button>
    </hamur-carousel-next>
  </div>
  <hamur-carousel-viewport class="carousel-viewport" tabindex="0">
    <hamur-carousel-slide class="carousel-slide">
      <p class="carousel-slide-title">Dunes</p>
      <p class="muted">Wind sets the shape of the sand.</p>
    </hamur-carousel-slide>
    <hamur-carousel-slide class="carousel-slide">
      <p class="carousel-slide-title">Glacier</p>
      <p class="muted">Ice that moves a few metres a year.</p>
    </hamur-carousel-slide>
    <hamur-carousel-slide class="carousel-slide">
      <p class="carousel-slide-title">Harbor</p>
      <p class="muted">Boats in at dusk, out before dawn.</p>
    </hamur-carousel-slide>
    <hamur-carousel-slide class="carousel-slide">
      <p class="carousel-slide-title">Canyon</p>
      <p class="muted">A river cut it over millions of years.</p>
    </hamur-carousel-slide>
    <hamur-carousel-slide class="carousel-slide">
      <p class="carousel-slide-title">Forest</p>
      <p class="muted">Rain on moss and old cedar.</p>
    </hamur-carousel-slide>
  </hamur-carousel-viewport>
  <hamur-carousel-tab-list class="carousel-tabs">
    <hamur-carousel-tab page="0"><button type="button" class="carousel-tab"></button></hamur-carousel-tab>
    <hamur-carousel-tab page="1"><button type="button" class="carousel-tab"></button></hamur-carousel-tab>
    <hamur-carousel-tab page="2"><button type="button" class="carousel-tab"></button></hamur-carousel-tab>
    <hamur-carousel-tab page="3"><button type="button" class="carousel-tab"></button></hamur-carousel-tab>
    <hamur-carousel-tab page="4"><button type="button" class="carousel-tab"></button></hamur-carousel-tab>
  </hamur-carousel-tab-list>
</hamur-carousel>

<style>
  hamur-carousel,
  hamur-carousel-viewport,
  hamur-carousel-slide,
  hamur-carousel-tab-list {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/carousel')
    })()
  },
})
