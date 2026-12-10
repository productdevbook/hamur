import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div>
  <h3 id="segment-group-view" class="segment-group-heading">View</h3>
  <hamur-segment-group class="segment-group" id="view" aria-labelledby="segment-group-view">
    <hamur-segment-group-indicator class="segment-group-indicator"></hamur-segment-group-indicator>
    <hamur-segment-group-item class="segment-group-item" data-value="day">Day</hamur-segment-group-item>
    <hamur-segment-group-item class="segment-group-item" data-value="week"
      >Week</hamur-segment-group-item
    >
    <hamur-segment-group-item class="segment-group-item" data-value="month"
      >Month</hamur-segment-group-item
    >
  </hamur-segment-group>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/segment-group')
      const document = webDocument(el)

      // An Item's and the group's value can be any value, so it is a property.
      for (const item of document.querySelectorAll('hamur-segment-group-item'))
        item.value = item.dataset.value
      document.querySelector('#view').value = 'week'
    })()
  },
})
