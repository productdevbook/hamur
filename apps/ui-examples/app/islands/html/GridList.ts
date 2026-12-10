import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-grid-list class="grid-list" id="files" aria-label="Files" selectable>
    <hamur-grid-list-empty class="grid-list-empty">No files</hamur-grid-list-empty>
  </hamur-grid-list>
  <p class="muted">Last action: <span id="files-last">none</span></p>
</div>

<style>
  hamur-grid-list,
  hamur-grid-list-item {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/grid-list')
      const document = webDocument(el)

      const files = [
        { value: 'report', name: 'Report.pdf', details: '2.4 MB, edited today' },
        { value: 'invoice', name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
        { value: 'notes', name: 'Notes.md', details: '12 KB, edited Monday' },
        { value: 'photo', name: 'Photo.jpg', details: '3.1 MB, edited last week' },
      ]
      const root = document.querySelector('#files')
      const empty = root.querySelector('hamur-grid-list-empty')
      const last = document.querySelector('#files-last')

      for (const file of files) {
        const item = document.createElement('hamur-grid-list-item')
        item.className = 'grid-list-item'
        item.innerHTML = `
            <hamur-grid-list-item-content class="grid-list-cell">
              <span class="grid-list-body">
                <hamur-grid-list-item-text class="grid-list-text"></hamur-grid-list-item-text>
                <hamur-grid-list-item-description class="grid-list-description"></hamur-grid-list-item-description>
              </span>
              <button type="button" class="grid-list-action" data-share>Share</button>
              <button type="button" class="grid-list-action" data-delete>Delete</button>
            </hamur-grid-list-item-content>`
        item.querySelector('hamur-grid-list-item-text').textContent = file.name
        item.querySelector('hamur-grid-list-item-description').textContent = file.details
        item.querySelector('[data-delete]').setAttribute('aria-label', `Delete ${file.name}`)
        item.querySelector('[data-share]').addEventListener('click', () => {
          last.textContent = `Shared ${file.name}`
        })
        item.querySelector('[data-delete]').addEventListener('click', () => {
          item.remove()
          last.textContent = `Deleted ${file.name}`
        })
        // A row's value and its action are properties.
        item.value = file.value
        item.onAction = () => {
          last.textContent = `Opened ${file.name}`
        }
        root.insertBefore(item, empty)
      }
      root.value = 'report'
    })()
  },
})
