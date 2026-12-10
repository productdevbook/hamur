import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <div class="overflow-list-frame">
    <hamur-overflow-list class="overflow-list" id="teams">
      <hamur-overflow-list-item class="overflow-list-chip" value="Design">Design</hamur-overflow-list-item>
      <hamur-overflow-list-item class="overflow-list-chip" value="Engineering"
        >Engineering</hamur-overflow-list-item
      >
      <hamur-overflow-list-item class="overflow-list-chip" value="Marketing"
        >Marketing</hamur-overflow-list-item
      >
      <hamur-overflow-list-item class="overflow-list-chip" value="Sales">Sales</hamur-overflow-list-item>
      <hamur-overflow-list-item class="overflow-list-chip" value="Support"
        >Support</hamur-overflow-list-item
      >
      <hamur-overflow-list-item class="overflow-list-chip" value="Legal">Legal</hamur-overflow-list-item>
      <hamur-overflow-list-item class="overflow-list-chip" value="Finance"
        >Finance</hamur-overflow-list-item
      >
      <hamur-overflow-list-item class="overflow-list-chip" value="People">People</hamur-overflow-list-item>
      <hamur-overflow-list-indicator class="overflow-list-indicator"
        ><button type="button" class="button" id="more"></button
      ></hamur-overflow-list-indicator>
    </hamur-overflow-list>
  </div>
  <p class="muted" id="hidden">Nothing hidden</p>
</div>

<style>
  hamur-overflow-list {
    display: flex;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/overflow-list')
      const document = webDocument(el)

      // The Indicator holds your trigger; the root's `hiddenitemschange` event lists the hidden Items.
      const list = document.querySelector('#teams')
      const more = document.querySelector('#more')
      list.addEventListener('hiddenitemschange', (event) => {
        const values = event.detail.value.map((item: { value: string }) => item.value)
        more.textContent = `${values.length} more`
        document.querySelector('#hidden').textContent = values.length
          ? `Hidden: ${values.join(', ')}`
          : 'Nothing hidden'
      })
    })()
  },
})
