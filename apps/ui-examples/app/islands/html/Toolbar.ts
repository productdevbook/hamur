import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-toolbar class="toolbar" aria-label="Formatting">
    <hamur-toolbar-group class="toolbar-group" aria-label="Text style">
      <hamur-toolbar-button
        ><button class="toolbar-button" data-name="Bold">Bold</button></hamur-toolbar-button
      >
      <hamur-toolbar-button
        ><button class="toolbar-button" data-name="Italic">Italic</button></hamur-toolbar-button
      >
    </hamur-toolbar-group>
    <hamur-toolbar-separator class="toolbar-separator"></hamur-toolbar-separator>
    <hamur-toolbar-button disabled>
      <button class="toolbar-button" data-name="Strike">Strike</button>
    </hamur-toolbar-button>
    <hamur-toolbar-separator class="toolbar-separator"></hamur-toolbar-separator>
    <hamur-toolbar-input>
      <input class="input toolbar-input" aria-label="Font size" value="14" />
    </hamur-toolbar-input>
    <hamur-toolbar-link
      ><a class="toolbar-link" href="#toolbar">Edited 51m ago</a></hamur-toolbar-link
    >
  </hamur-toolbar>
  <p class="muted">Last pressed: <span id="state">nothing yet</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/toolbar')
      const document = webDocument(el)

      for (const button of document.querySelectorAll('.toolbar-button'))
        button.addEventListener('click', () => {
          document.querySelector('#state').textContent = button.dataset.name ?? ''
        })
    })()
  },
})
