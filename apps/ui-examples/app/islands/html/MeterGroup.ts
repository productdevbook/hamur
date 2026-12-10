import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-meter-group class="range" id="storage">
    <div class="range-head">
      <hamur-meter-group-label>Storage used</hamur-meter-group-label>
      <hamur-meter-group-value class="muted"></hamur-meter-group-value>
    </div>
    <hamur-meter-group-track class="range-track range-group-track">
      <hamur-meter-group-indicator class="range-group-fill" index="0"></hamur-meter-group-indicator>
      <hamur-meter-group-indicator class="range-group-fill" index="1"></hamur-meter-group-indicator>
      <hamur-meter-group-indicator class="range-group-fill" index="2"></hamur-meter-group-indicator>
    </hamur-meter-group-track>
    <div class="range-group-legend">
      <hamur-meter-group-item class="range-group-item" index="0">
        <hamur-meter-group-item-label>Apps</hamur-meter-group-item-label>
        <hamur-meter-group-item-value class="muted"></hamur-meter-group-item-value>
      </hamur-meter-group-item>
      <hamur-meter-group-item class="range-group-item" index="1">
        <hamur-meter-group-item-label>Photos</hamur-meter-group-item-label>
        <hamur-meter-group-item-value class="muted"></hamur-meter-group-item-value>
      </hamur-meter-group-item>
      <hamur-meter-group-item class="range-group-item" index="2">
        <hamur-meter-group-item-label>System</hamur-meter-group-item-label>
        <hamur-meter-group-item-value class="muted"></hamur-meter-group-item-value>
      </hamur-meter-group-item>
    </div>
  </hamur-meter-group>
  <div class="row">
    <button type="button" class="button" id="delete">Delete photos</button>
    <button type="button" class="button" id="import">Import photos</button>
  </div>
</div>

<style>
  hamur-meter-group,
  hamur-meter-group-track,
  hamur-meter-group-indicator,
  hamur-meter-group-item {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/meter-group')
      const document = webDocument(el)

      // `value` is a property: one number per Item.
      const group = document.querySelector('#storage')
      group.value = [20, 35, 12]
      const change = (by: number) => {
        const [apps, photos, system] = group.value
        group.value = [apps, Math.max(0, Math.min(100 - apps - system, photos + by)), system]
      }
      document.querySelector('#delete').addEventListener('click', () => change(-10))
      document.querySelector('#import').addEventListener('click', () => change(10))
    })()
  },
})
