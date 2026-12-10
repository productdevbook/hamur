import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <div class="row">
    <button id="save" class="button" type="button">Save <kbd aria-hidden="true"></kbd></button>
  </div>
  <p class="muted">Saved <span id="count">0</span> times</p>
</div>`,
  hydrate(el) {
    void (async () => {
      const { getHotkeyKeys, registerHotkey } = await import('@hamur/ui-web/hotkeys')
      const document = webDocument(el)

      const glyphs: Record<string, string> = { Meta: '⌘', Control: 'Ctrl' }
      const keys = getHotkeyKeys('Mod+S')[0]
      const button = document.querySelector('#save')
      button.querySelector('kbd').textContent = keys
        .map((key) => glyphs[key] ?? key)
        .join(keys.includes('Meta') ? '' : '+')
      let count = 0
      const save = () => {
        count += 1
        document.querySelector('#count').textContent = String(count)
      }
      button.addEventListener('click', save)
      registerHotkey('Mod+S', save, { control: button })
    })()
  },
})
