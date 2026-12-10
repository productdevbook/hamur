import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-progress-group class="range" id="publish">
    <div class="range-head">
      <hamur-progress-group-label>Publishing the video</hamur-progress-group-label>
      <hamur-progress-group-value class="muted"></hamur-progress-group-value>
    </div>
    <hamur-progress-group-track class="range-track range-group-track">
      <hamur-progress-group-indicator class="range-group-fill" index="0"></hamur-progress-group-indicator>
      <hamur-progress-group-indicator class="range-group-fill" index="1"></hamur-progress-group-indicator>
      <hamur-progress-group-indicator class="range-group-fill" index="2"></hamur-progress-group-indicator>
    </hamur-progress-group-track>
    <div class="range-group-legend">
      <hamur-progress-group-item class="range-group-item" index="0">
        <hamur-progress-group-item-label>Upload</hamur-progress-group-item-label>
        <hamur-progress-group-item-value class="muted"></hamur-progress-group-item-value>
      </hamur-progress-group-item>
      <hamur-progress-group-item class="range-group-item" index="1">
        <hamur-progress-group-item-label>Process</hamur-progress-group-item-label>
        <hamur-progress-group-item-value class="muted"></hamur-progress-group-item-value>
      </hamur-progress-group-item>
      <hamur-progress-group-item class="range-group-item" index="2">
        <hamur-progress-group-item-label>Publish</hamur-progress-group-item-label>
        <hamur-progress-group-item-value class="muted"></hamur-progress-group-item-value>
      </hamur-progress-group-item>
    </div>
  </hamur-progress-group>
  <div class="row">
    <button type="button" class="button" id="next">Next step</button>
    <button type="button" class="button" id="reset">Reset</button>
  </div>
</div>

<style>
  hamur-progress-group,
  hamur-progress-group-track,
  hamur-progress-group-indicator,
  hamur-progress-group-item {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/progress-group')
      const document = webDocument(el)

      const steps = [
        [20, 0, 0],
        [40, 0, 0],
        [40, 20, 0],
        [40, 35, 0],
        [40, 35, 15],
        [40, 35, 25],
      ]
      let step = 0
      // `value` is a property: one number per Item.
      const group = document.querySelector('#publish')
      group.value = steps[step]
      document.querySelector('#next').addEventListener('click', () => {
        step = Math.min(steps.length - 1, step + 1)
        group.value = steps[step]
      })
      document.querySelector('#reset').addEventListener('click', () => {
        step = 0
        group.value = steps[step]
      })
    })()
  },
})
