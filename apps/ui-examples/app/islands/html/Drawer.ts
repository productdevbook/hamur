import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-drawer>
  <hamur-drawer-trigger>
    <button type="button" class="button">Open drawer</button>
  </hamur-drawer-trigger>
  <hamur-drawer-portal>
    <hamur-drawer-backdrop class="backdrop drawer-backdrop"></hamur-drawer-backdrop>
    <hamur-drawer-viewport class="drawer-viewport">
      <hamur-drawer-popup class="drawer">
        <hamur-drawer-content>
          <hamur-drawer-title class="dialog-title">Filters</hamur-drawer-title>
          <hamur-drawer-description class="muted">
            Narrow the list down. Swipe right or press Esc to close.
          </hamur-drawer-description>
          <div class="actions">
            <hamur-drawer-close>
              <button type="button" class="button">Done</button>
            </hamur-drawer-close>
          </div>
        </hamur-drawer-content>
      </hamur-drawer-popup>
    </hamur-drawer-viewport>
  </hamur-drawer-portal>
</hamur-drawer>

<style>
  hamur-drawer-popup,
  hamur-drawer-title,
  hamur-drawer-description {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/drawer')
      const document = webDocument(el)

      document.querySelector('hamur-drawer').swipeDirection = 'right'
    })()
  },
})
