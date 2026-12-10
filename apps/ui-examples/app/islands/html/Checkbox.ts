import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <label class="row">
    <hamur-checkbox class="checkbox" id="terms">
      <hamur-checkbox-indicator class="checkbox-indicator">✓</hamur-checkbox-indicator>
    </hamur-checkbox>
    Accept the terms
  </label>
  <label class="row">
    <hamur-checkbox class="checkbox" checked>
      <hamur-checkbox-indicator class="checkbox-indicator">✓</hamur-checkbox-indicator>
    </hamur-checkbox>
    Send me updates
  </label>
  <label class="row">
    <hamur-checkbox class="checkbox" disabled>
      <hamur-checkbox-indicator class="checkbox-indicator">✓</hamur-checkbox-indicator>
    </hamur-checkbox>
    Disabled
  </label>
  <p class="muted">The terms are <span id="state">not accepted</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/checkbox')
      const document = webDocument(el)

      document.querySelector('#terms').addEventListener('checkedchange', (event) => {
        document.querySelector('#state').textContent = event.detail.value
          ? 'accepted'
          : 'not accepted'
      })
    })()
  },
})
