import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <div class="row">
    <hamur-button>
      <button class="button" id="save">Save changes</button>
    </hamur-button>
    <hamur-button disabled>
      <button class="button">Disabled</button>
    </hamur-button>
    <hamur-button disabled focusable-when-disabled>
      <button class="button">Focusable</button>
    </hamur-button>
  </div>
  <p class="muted">Saved <span id="count">0</span> times</p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/button')
      const document = webDocument(el)

      let count = 0
      document.querySelector('#save').addEventListener('click', () => {
        count += 1
        document.querySelector('#count').textContent = String(count)
      })
    })()
  },
})
