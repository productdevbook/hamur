import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <div class="actions">
    <button class="button" type="button" id="toggle" aria-expanded="false">Show panel</button>
  </div>
  <hamur-presence class="presence-panel">
    <p>Your changes are saved as a draft.</p>
  </hamur-presence>
</div>

<style>
  hamur-presence {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/presence')
      const document = webDocument(el)

      const toggle = document.querySelector('#toggle')
      const presence = document.querySelector('hamur-presence')
      toggle.addEventListener('click', () => {
        const present = !presence.hasAttribute('present')
        presence.toggleAttribute('present', present)
        toggle.setAttribute('aria-expanded', String(present))
        toggle.textContent = present ? 'Hide panel' : 'Show panel'
      })
    })()
  },
})
