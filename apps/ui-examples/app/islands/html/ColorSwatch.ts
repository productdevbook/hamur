import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<ul class="color-swatch-list">
  <li>
    <hamur-color-swatch class="color-swatch color-swatch-large" color="#6699cc"></hamur-color-swatch>
    <span class="muted">#6699cc</span>
  </li>
  <li>
    <hamur-color-swatch
      class="color-swatch color-swatch-large"
      color="rgb(229 72 77 / 0.5)"
    ></hamur-color-swatch>
    <span class="muted">Red at 50%</span>
  </li>
  <li>
    <hamur-color-swatch class="color-swatch color-swatch-large"></hamur-color-swatch>
    <span class="muted">None</span>
  </li>
</ul>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/color-swatch')
    })()
  },
})
