import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-toast>
  <button type="button" class="button">Save draft</button>
  <hamur-toast-portal>
    <hamur-toast-viewport class="toast-viewport">
      <template>
        <hamur-toast-toast class="toast">
          <hamur-toast-content class="toast-content">
            <hamur-toast-title class="toast-title"></hamur-toast-title>
            <hamur-toast-description class="muted"></hamur-toast-description>
            <hamur-toast-close>
              <button type="button" class="toast-close" aria-label="Dismiss">Dismiss</button>
            </hamur-toast-close>
          </hamur-toast-content>
        </hamur-toast-toast>
      </template>
    </hamur-toast-viewport>
  </hamur-toast-portal>
</hamur-toast>

<style>
  hamur-toast-toast,
  hamur-toast-content,
  hamur-toast-title,
  hamur-toast-description {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/toast')
      const document = webDocument(el)

      const provider = document.querySelector('hamur-toast')
      let count = 0
      provider.querySelector(':scope > button').addEventListener('click', () => {
        count += 1
        provider.manager.add({
          title: `Draft ${count} saved`,
          description: 'You can find it in your drafts.',
        })
      })
    })()
  },
})
