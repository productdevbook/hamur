import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-preview-card>
  <p class="preview-text">
    The principles of good
    <hamur-preview-card-trigger>
      <a class="preview-link" href="#typography">typography</a>
    </hamur-preview-card-trigger>
    hold up on screens too.
  </p>
  <hamur-preview-card-portal>
    <hamur-preview-card-positioner>
      <hamur-preview-card-popup class="popover preview-card">
        <hamur-preview-card-arrow class="arrow"></hamur-preview-card-arrow>
        <p class="popover-title">Typography</p>
        <p class="muted">
          The craft of arranging type so that written words are legible and pleasant to read.
        </p>
      </hamur-preview-card-popup>
    </hamur-preview-card-positioner>
  </hamur-preview-card-portal>
</hamur-preview-card>

<style>
  hamur-preview-card-popup {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/preview-card')
    })()
  },
})
