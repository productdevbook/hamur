import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="field">
  <span id="color-token-label" class="color-swatch-picker-label">Accent token</span>
  <hamur-color-swatch-picker
    class="color-swatch-picker"
    id="token"
    aria-labelledby="color-token-label"
    value="#0090ff"
  >
    <hamur-color-swatch-picker-item class="color-swatch-picker-item" value="#e5484d" aria-label="Danger"></hamur-color-swatch-picker-item>
    <hamur-color-swatch-picker-item class="color-swatch-picker-item" value="#f76b15" aria-label="Warning"></hamur-color-swatch-picker-item>
    <hamur-color-swatch-picker-item class="color-swatch-picker-item" value="#ffc53d" aria-label="Caution"></hamur-color-swatch-picker-item>
    <hamur-color-swatch-picker-item class="color-swatch-picker-item" value="#46a758" aria-label="Success"></hamur-color-swatch-picker-item>
    <hamur-color-swatch-picker-item class="color-swatch-picker-item" value="#0090ff" aria-label="Info"></hamur-color-swatch-picker-item>
    <hamur-color-swatch-picker-item class="color-swatch-picker-item" value="#8e4ec6" aria-label="Brand"></hamur-color-swatch-picker-item>
  </hamur-color-swatch-picker>
  <p class="muted" id="token-name">Info</p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/color-swatch-picker')
      const document = webDocument(el)

      const picker = document.querySelector('#token')
      picker.addEventListener('valuechange', (event) => {
        const item = picker.querySelector(`[value="${event.detail.value}"]`)
        document.querySelector('#token-name').textContent =
          item?.getAttribute('aria-label') ?? 'None'
      })
    })()
  },
})
