import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<div class="stack">
  <div>
    <strong>Base UI</strong>
    <p class="muted">An unstyled component library.</p>
  </div>
  <hamur-separator class="separator"></hamur-separator>
  <div class="row separated">
    <span>Docs</span>
    <hamur-separator class="separator" orientation="vertical"></hamur-separator>
    <span>Components</span>
    <hamur-separator class="separator" orientation="vertical"></hamur-separator>
    <span>Releases</span>
  </div>
</div>

<style>
  hamur-separator {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/separator')
    })()
  },
})
