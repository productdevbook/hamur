import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<div class="field">
  <span id="rating-recipe-label" class="rating-label">Rate this recipe</span>
  <hamur-rating class="rating" value="3" aria-labelledby="rating-recipe-label">
    <hamur-rating-item class="rating-item" value="1"></hamur-rating-item>
    <hamur-rating-item class="rating-item" value="2"></hamur-rating-item>
    <hamur-rating-item class="rating-item" value="3"></hamur-rating-item>
    <hamur-rating-item class="rating-item" value="4"></hamur-rating-item>
    <hamur-rating-item class="rating-item" value="5"></hamur-rating-item>
    <hamur-rating-value class="rating-value"></hamur-rating-value>
    <hamur-rating-clear><button class="button rating-clear">Clear</button></hamur-rating-clear>
  </hamur-rating>
</div>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/rating')
    })()
  },
})
