import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <h3 id="sortable-list-today" class="sortable-list-heading">Today</h3>
  <hamur-sortable-list class="sortable-list" id="tasks">
    <hamur-sortable-list-list class="sortable-list-list" aria-labelledby="sortable-list-today">
    </hamur-sortable-list-list>
  </hamur-sortable-list>
</div>

<style>
  hamur-sortable-list,
  hamur-sortable-list-list,
  hamur-sortable-list-item {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/sortable-list')
      const document = webDocument(el)

      const tasks = [
        'Plan the sprint',
        'Review pull requests',
        'Fix the flaky test',
        'Write the release notes',
        'Update the changelog',
      ]
      const root = document.querySelector('#tasks')
      const list = root.querySelector('hamur-sortable-list-list')
      for (const task of tasks) {
        const item = document.createElement('hamur-sortable-list-item')
        item.className = 'sortable-list-item'
        item.setAttribute('value', task)
        item.innerHTML = `
            <hamur-sortable-list-handle>
              <button type="button" class="sortable-list-handle">
                <svg class="sortable-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
                </svg>
              </button>
            </hamur-sortable-list-handle>
            <span class="sortable-list-text"></span>`
        item.querySelector('.sortable-list-text').textContent = task
        list.append(item)
      }
      // The order is the Root's value, a property; the List keeps its Items in that order.
      root.value = tasks
    })()
  },
})
