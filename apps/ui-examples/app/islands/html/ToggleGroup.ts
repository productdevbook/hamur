import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-toggle-group class="toggle-group" id="align" aria-label="Alignment">
    <hamur-toggle value="left"><button class="toggle">Left</button></hamur-toggle>
    <hamur-toggle value="center"><button class="toggle">Center</button></hamur-toggle>
    <hamur-toggle value="right"><button class="toggle">Right</button></hamur-toggle>
  </hamur-toggle-group>
  <hamur-toggle-group class="toggle-group" id="styles" multiple aria-label="Text style">
    <hamur-toggle value="bold"><button class="toggle">Bold</button></hamur-toggle>
    <hamur-toggle value="italic"><button class="toggle">Italic</button></hamur-toggle>
    <hamur-toggle value="underline" disabled>
      <button class="toggle">Underline</button>
    </hamur-toggle>
  </hamur-toggle-group>
  <p class="muted">
    Align: <span id="align-state">left</span>. Styles: <span id="styles-state">none</span>
  </p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/toggle')
      await import('@hamur/ui-web/toggle-group')
      const document = webDocument(el)

      // A group's value is a list, so it is a property.
      const align = document.querySelector('#align')
      align.value = ['left']
      for (const id of ['align', 'styles'])
        document.querySelector(`#${id}`).addEventListener('valuechange', (event) => {
          document.querySelector(`#${id}-state`).textContent =
            event.detail.value.join(', ') || 'none'
        })
    })()
  },
})
