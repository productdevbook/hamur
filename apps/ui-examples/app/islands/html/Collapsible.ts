import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-collapsible class="collapsible" id="keys">
    <hamur-collapsible-trigger>
      <button type="button" class="button">Recovery keys</button>
    </hamur-collapsible-trigger>
    <hamur-collapsible-panel class="collapsible-panel">
      <ul class="keys">
        <li>alien-bean-pasta</li>
        <li>wasp-eagle-engine</li>
        <li>ping-pong-table</li>
      </ul>
    </hamur-collapsible-panel>
  </hamur-collapsible>
  <p class="muted">Panel is <span id="state">closed</span></p>
</div>

<style>
  hamur-collapsible,
  hamur-collapsible-panel {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/collapsible')
      const document = webDocument(el)

      document.querySelector('#keys').addEventListener('openchange', (event) => {
        document.querySelector('#state').textContent = event.detail.value ? 'open' : 'closed'
      })
    })()
  },
})
