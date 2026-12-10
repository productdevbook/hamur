import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-input id="name">
    <input class="input" aria-label="Name" placeholder="Your name" />
  </hamur-input>
  <p class="muted">Hello, <span id="state">stranger</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/input')
      const document = webDocument(el)

      document.querySelector('#name').addEventListener('valuechange', (event) => {
        document.querySelector('#state').textContent = event.detail.value || 'stranger'
      })
    })()
  },
})
