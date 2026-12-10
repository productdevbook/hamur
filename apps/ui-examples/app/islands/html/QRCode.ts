import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-qr-code class="qr-code" value="https://example.com/r/42">
  <hamur-qr-code-frame>
    <svg class="qr-code-frame"></svg>
  </hamur-qr-code-frame>
</hamur-qr-code>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/qr-code')
    })()
  },
})
