import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-angle-slider class="angle-slider" value="120">
  <hamur-angle-slider-label>Rotation</hamur-angle-slider-label>
  <hamur-angle-slider-control class="angle-slider-control">
    <hamur-angle-slider-indicator class="angle-slider-indicator"></hamur-angle-slider-indicator>
    <hamur-angle-slider-value class="angle-slider-value"></hamur-angle-slider-value>
    <hamur-angle-slider-thumb class="slider-thumb angle-slider-thumb"></hamur-angle-slider-thumb>
  </hamur-angle-slider-control>
</hamur-angle-slider>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/angle-slider')
      const document = webDocument(el)

      // The Markers every 30 degrees, before the Thumb.
      const thumb = document.querySelector('hamur-angle-slider-thumb')
      for (let value = 0; value < 360; value += 30) {
        const marker = document.createElement('hamur-angle-slider-marker')
        marker.className = 'angle-slider-marker'
        marker.setAttribute('value', String(value))
        thumb.before(marker)
      }
    })()
  },
})
