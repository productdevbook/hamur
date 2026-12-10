import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-live-announcer></hamur-live-announcer>
  <div class="actions">
    <button class="button" type="button" id="add">Add item</button>
    <button class="button danger" type="button" id="fail">Add with error</button>
  </div>
  <ul class="la-list"></ul>
  <p class="muted">Announced: <span class="la-said">Nothing yet</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      const { announce } = await import('@hamur/ui-web/live-announcer')
      const document = webDocument(el)

      const list = document.querySelector('.la-list')
      const said = document.querySelector('.la-said')
      document.querySelector('#add').addEventListener('click', () => {
        const item = document.createElement('li')
        item.textContent = `Item ${list.children.length + 1}`
        list.append(item)
        announce('Item added')
        said.textContent = 'Item added (polite)'
      })
      document.querySelector('#fail').addEventListener('click', () => {
        announce('Could not add item', { politeness: 'assertive' })
        said.textContent = 'Could not add item (assertive)'
      })
    })()
  },
})
