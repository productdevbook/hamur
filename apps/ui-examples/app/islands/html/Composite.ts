import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-composite
    id="formatting"
    class="toolbar"
    role="toolbar"
    aria-label="Text formatting"
    orientation="horizontal"
    enable-home-and-end-keys
  >
    <hamur-composite-item class="toolbar-button" role="button">Bold</hamur-composite-item>
    <hamur-composite-item class="toolbar-button" role="button">Italic</hamur-composite-item>
    <hamur-composite-item class="toolbar-button" role="button">Underline</hamur-composite-item>
    <hamur-composite-item class="toolbar-button" role="button" disabled>Strike</hamur-composite-item>
  </hamur-composite>
  <p class="muted">Last pressed: <span id="last">nothing yet</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/composite')
      const document = webDocument(el)

      document.querySelector('#formatting').addEventListener('click', (event) => {
        const item = event.target.closest('hamur-composite-item')
        if (item && !item.hasAttribute('disabled')) {
          document.querySelector('#last').textContent = item.textContent
        }
      })
    })()
  },
})
