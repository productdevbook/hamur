import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <div class="row">
    <hamur-toggle id="bold">
      <button class="toggle" aria-label="Bold">Bold</button>
    </hamur-toggle>
    <hamur-toggle disabled>
      <button class="toggle" aria-label="Italic">Italic</button>
    </hamur-toggle>
  </div>
  <p class="muted">Bold is <span id="state">off</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/toggle')
      const document = webDocument(el)

      document.querySelector('#bold').addEventListener('pressedchange', (event) => {
        document.querySelector('#state').textContent = event.detail.value ? 'on' : 'off'
      })
    })()
  },
})
