import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-progress class="range" id="upload">
    <div class="range-head">
      <hamur-progress-label>Uploading</hamur-progress-label>
      <hamur-progress-value class="muted"></hamur-progress-value>
    </div>
    <hamur-progress-track class="range-track">
      <hamur-progress-indicator class="range-fill"></hamur-progress-indicator>
    </hamur-progress-track>
  </hamur-progress>
  <div class="row">
    <button type="button" class="button" id="add">Add 20</button>
    <button type="button" class="button" id="indeterminate">Indeterminate</button>
    <button type="button" class="button" id="reset">Reset</button>
  </div>
</div>

<style>
  hamur-progress,
  hamur-progress-track,
  hamur-progress-indicator {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/progress')
      const document = webDocument(el)

      // `value` is a property: `null` makes the bar indeterminate.
      const progress = document.querySelector('#upload')
      progress.value = 20
      document.querySelector('#add').addEventListener('click', () => {
        progress.value = Math.min(100, (progress.value ?? 0) + 20)
      })
      document.querySelector('#indeterminate').addEventListener('click', () => {
        progress.value = null
      })
      document.querySelector('#reset').addEventListener('click', () => {
        progress.value = 20
      })
    })()
  },
})
