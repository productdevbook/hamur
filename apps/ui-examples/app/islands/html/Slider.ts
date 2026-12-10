import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-slider class="slider" id="volume">
    <div class="slider-head">
      <hamur-slider-label>Volume</hamur-slider-label>
      <hamur-slider-value class="muted"></hamur-slider-value>
    </div>
    <hamur-slider-control class="slider-control">
      <hamur-slider-track class="slider-track">
        <hamur-slider-indicator class="slider-indicator"></hamur-slider-indicator>
        <hamur-slider-thumb class="slider-thumb" aria-label="Volume"></hamur-slider-thumb>
      </hamur-slider-track>
    </hamur-slider-control>
  </hamur-slider>
  <hamur-slider class="slider" id="price" min-steps-between-values="5">
    <div class="slider-head">
      <hamur-slider-label>Price range</hamur-slider-label>
      <hamur-slider-value class="muted"></hamur-slider-value>
    </div>
    <hamur-slider-control class="slider-control">
      <hamur-slider-track class="slider-track">
        <hamur-slider-indicator class="slider-indicator"></hamur-slider-indicator>
        <hamur-slider-thumb
          class="slider-thumb"
          index="0"
          aria-label="Minimum price"
        ></hamur-slider-thumb>
        <hamur-slider-thumb
          class="slider-thumb"
          index="1"
          aria-label="Maximum price"
        ></hamur-slider-thumb>
      </hamur-slider-track>
    </hamur-slider-control>
  </hamur-slider>
</div>

<style>
  hamur-slider,
  hamur-slider-control,
  hamur-slider-track,
  hamur-slider-indicator,
  hamur-slider-thumb {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/slider')
      const document = webDocument(el)

      // A slider's value is a number or an array of numbers, so it is a property.
      document.querySelector('#volume').value = 30
      document.querySelector('#price').value = [20, 60]
    })()
  },
})
