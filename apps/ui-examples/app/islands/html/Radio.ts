import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-radio-group class="stack" id="size">
    <label class="row">
      <hamur-radio class="radio" data-value="small">
        <hamur-radio-indicator class="radio-indicator"></hamur-radio-indicator>
      </hamur-radio>
      Small
    </label>
    <label class="row">
      <hamur-radio class="radio" data-value="medium">
        <hamur-radio-indicator class="radio-indicator"></hamur-radio-indicator>
      </hamur-radio>
      Medium
    </label>
    <label class="row">
      <hamur-radio class="radio" data-value="large" disabled>
        <hamur-radio-indicator class="radio-indicator"></hamur-radio-indicator>
      </hamur-radio>
      Large (sold out)
    </label>
  </hamur-radio-group>
  <p class="muted">Size: <span id="state">medium</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/radio')
      await import('@hamur/ui-web/radio-group')
      const document = webDocument(el)

      // A radio's and a group's value can be any value, so it is a property.
      for (const radio of document.querySelectorAll('hamur-radio'))
        radio.value = radio.dataset.value
      const size = document.querySelector('#size')
      size.value = 'medium'
      size.addEventListener('valuechange', (event) => {
        document.querySelector('#state').textContent = event.detail.value
      })
    })()
  },
})
