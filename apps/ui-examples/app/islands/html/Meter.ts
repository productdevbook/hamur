import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-meter class="range" id="storage">
    <div class="range-head">
      <hamur-meter-label>Storage used</hamur-meter-label>
      <hamur-meter-value class="muted"></hamur-meter-value>
    </div>
    <hamur-meter-track class="range-track">
      <hamur-meter-indicator class="range-fill"></hamur-meter-indicator>
    </hamur-meter-track>
  </hamur-meter>
  <div class="row">
    <button type="button" class="button" id="free">Free 10</button>
    <button type="button" class="button" id="use">Use 10</button>
  </div>
</div>

<style>
  hamur-meter,
  hamur-meter-track,
  hamur-meter-indicator {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/meter')
      const document = webDocument(el)

      // `value` is a property.
      const meter = document.querySelector('#storage')
      meter.value = 24
      document.querySelector('#free').addEventListener('click', () => {
        meter.value = Math.max(0, meter.value - 10)
      })
      document.querySelector('#use').addEventListener('click', () => {
        meter.value = Math.min(100, meter.value + 10)
      })
    })()
  },
})
