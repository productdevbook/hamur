import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-splitter class="splitter">
  <hamur-splitter-panel id="files" value="files" aria-label="Files" class="splitter-panel">
    <div class="splitter-pane">
      <p class="splitter-pane-title">Files</p>
      <p class="muted">index.ts</p>
      <p class="muted">styles.css</p>
    </div>
  </hamur-splitter-panel>
  <hamur-splitter-separator class="splitter-separator"></hamur-splitter-separator>
  <hamur-splitter-panel id="editor" value="editor" aria-label="Editor" class="splitter-panel">
    <div class="splitter-pane">
      <p class="splitter-pane-title">Editor</p>
      <p class="muted">Drag the line, or focus it and press the arrow keys.</p>
    </div>
  </hamur-splitter-panel>
</hamur-splitter>

<style>
  hamur-splitter,
  hamur-splitter-panel,
  hamur-splitter-separator {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/splitter')
      const document = webDocument(el)

      // A panel's sizes are numbers (percent) or strings ('240px'): properties, set before the panels upgrade.
      Object.assign(document.querySelector('#files'), { defaultSize: 35, minSize: 20 })
      Object.assign(document.querySelector('#editor'), { minSize: 30 })
    })()
  },
})
