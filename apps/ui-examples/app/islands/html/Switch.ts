import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<label class="row">
  <hamur-switch class="switch" id="airplane" checked>
    <hamur-switch-thumb class="thumb"></hamur-switch-thumb>
  </hamur-switch>
  Airplane mode
</label>
<p class="muted">Airplane mode is <span id="state">on</span></p>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/switch')
      const document = webDocument(el)

      document.querySelector('#airplane').addEventListener('checkedchange', (event) => {
        document.querySelector('#state').textContent = event.detail.value ? 'on' : 'off'
      })
    })()
  },
})
