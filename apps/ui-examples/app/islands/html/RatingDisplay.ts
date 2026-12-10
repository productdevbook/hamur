import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<div class="rating-summary">
  <hamur-rating-display class="rating" value="4.3">
    <hamur-rating-display-item class="rating-item" index="1"></hamur-rating-display-item>
    <hamur-rating-display-item class="rating-item" index="2"></hamur-rating-display-item>
    <hamur-rating-display-item class="rating-item" index="3"></hamur-rating-display-item>
    <hamur-rating-display-item class="rating-item" index="4"></hamur-rating-display-item>
    <hamur-rating-display-item class="rating-item" index="5"></hamur-rating-display-item>
  </hamur-rating-display>
  <p class="muted"><span aria-hidden="true">4.3 · </span>128 reviews</p>
</div>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/rating-display')
    })()
  },
})
