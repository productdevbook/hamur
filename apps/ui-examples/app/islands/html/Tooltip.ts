import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-tooltip-provider>
  <hamur-tooltip>
    <hamur-tooltip-trigger>
      <button type="button" class="button" aria-label="Bold">B</button>
    </hamur-tooltip-trigger>
    <hamur-tooltip-portal>
      <hamur-tooltip-positioner>
        <hamur-tooltip-popup class="tooltip">
          <hamur-tooltip-arrow class="arrow"></hamur-tooltip-arrow>
          Bold
        </hamur-tooltip-popup>
      </hamur-tooltip-positioner>
    </hamur-tooltip-portal>
  </hamur-tooltip>
</hamur-tooltip-provider>

<style>
  hamur-tooltip-popup {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/tooltip')
    })()
  },
})
