import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-dialog>
  <hamur-dialog-trigger>
    <button type="button" class="button">Open dialog</button>
  </hamur-dialog-trigger>
  <hamur-dialog-portal>
    <hamur-dialog-backdrop class="backdrop"></hamur-dialog-backdrop>
    <hamur-dialog-popup class="dialog">
      <hamur-dialog-title class="dialog-title">Discard draft?</hamur-dialog-title>
      <hamur-dialog-description class="muted">
        Your changes will be lost. This cannot be undone.
      </hamur-dialog-description>
      <div class="actions">
        <hamur-dialog-close>
          <button type="button" class="button">Keep editing</button>
        </hamur-dialog-close>
        <hamur-dialog-close>
          <button type="button" class="button danger">Discard</button>
        </hamur-dialog-close>
      </div>
    </hamur-dialog-popup>
  </hamur-dialog-portal>
</hamur-dialog>

<style>
  hamur-dialog-title,
  hamur-dialog-description {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/dialog')
    })()
  },
})
