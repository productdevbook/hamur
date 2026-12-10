import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-alert-dialog>
  <hamur-alert-dialog-trigger>
    <button type="button" class="button danger">Delete project</button>
  </hamur-alert-dialog-trigger>
  <hamur-alert-dialog-portal>
    <hamur-alert-dialog-backdrop class="backdrop"></hamur-alert-dialog-backdrop>
    <hamur-alert-dialog-popup class="dialog">
      <hamur-alert-dialog-title class="dialog-title">Delete this project?</hamur-alert-dialog-title>
      <hamur-alert-dialog-description class="muted">
        All of its files and settings will be removed for everyone.
      </hamur-alert-dialog-description>
      <div class="actions">
        <hamur-alert-dialog-close>
          <button type="button" class="button">Cancel</button>
        </hamur-alert-dialog-close>
        <hamur-alert-dialog-close>
          <button type="button" class="button danger">Delete</button>
        </hamur-alert-dialog-close>
      </div>
    </hamur-alert-dialog-popup>
  </hamur-alert-dialog-portal>
</hamur-alert-dialog>

<style>
  hamur-alert-dialog-title,
  hamur-alert-dialog-description {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/alert-dialog')
    })()
  },
})
