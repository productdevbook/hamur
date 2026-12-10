import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-popconfirm>
  <hamur-popconfirm-trigger>
    <button type="button" class="button danger">Delete</button>
  </hamur-popconfirm-trigger>
  <hamur-popconfirm-portal>
    <hamur-popconfirm-positioner>
      <hamur-popconfirm-popup class="popover">
        <hamur-popconfirm-arrow class="arrow"></hamur-popconfirm-arrow>
        <hamur-popconfirm-title class="popover-title">Delete this item?</hamur-popconfirm-title>
        <hamur-popconfirm-description class="muted">This cannot be undone.</hamur-popconfirm-description>
        <div class="actions">
          <hamur-popconfirm-cancel>
            <button type="button" class="button">Cancel</button>
          </hamur-popconfirm-cancel>
          <hamur-popconfirm-confirm>
            <button type="button" class="button danger">Delete</button>
          </hamur-popconfirm-confirm>
        </div>
      </hamur-popconfirm-popup>
    </hamur-popconfirm-positioner>
  </hamur-popconfirm-portal>
</hamur-popconfirm>

<style>
  hamur-popconfirm-popup,
  hamur-popconfirm-title,
  hamur-popconfirm-description {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/popconfirm')
    })()
  },
})
