import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <button class="button" type="button" id="open">Open panel</button>
  <div id="panel" hidden>
    <div class="backdrop"></div>
    <hamur-focus-trap class="focus-trap-panel" role="group" aria-label="Quick note" active="false">
      <h2 class="dialog-title">Quick note</h2>
      <p class="muted">Tab stays in this panel and the page behind it is inert.</p>
      <label class="field">
        <span class="select-label">Title</span>
        <input class="input" />
      </label>
      <div class="actions">
        <button class="button close" type="button">Cancel</button>
        <button class="button close" type="button">Save</button>
      </div>
    </hamur-focus-trap>
  </div>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/focus-trap')
      const document = webDocument(el)

      const panel = document.querySelector('#panel')
      const trap = panel.querySelector('hamur-focus-trap')
      const show = (open: boolean) => {
        panel.hidden = !open
        trap.active = open
      }
      document.querySelector('#open').addEventListener('click', () => show(true))
      for (const button of panel.querySelectorAll('.close')) {
        button.addEventListener('click', () => show(false))
      }
      trap.addEventListener('activechange', (event) => {
        if (!event.detail.value) show(false)
      })
    })()
  },
})
