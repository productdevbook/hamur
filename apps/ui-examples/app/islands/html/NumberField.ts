import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-number-field class="stack" id="quantity" min="1" max="10">
    <hamur-number-field-scrub-area class="scrub">
      <span>Quantity</span>
      <hamur-number-field-scrub-area-cursor class="scrub-cursor"
        >↔</hamur-number-field-scrub-area-cursor
      >
    </hamur-number-field-scrub-area>
    <hamur-number-field-group class="nf-group">
      <hamur-number-field-decrement>
        <button type="button" class="button" aria-label="Decrease">−</button>
      </hamur-number-field-decrement>
      <hamur-number-field-control>
        <input class="input nf-input" aria-label="Quantity" />
      </hamur-number-field-control>
      <hamur-number-field-increment>
        <button type="button" class="button" aria-label="Increase">+</button>
      </hamur-number-field-increment>
    </hamur-number-field-group>
  </hamur-number-field>
  <p class="muted">Quantity is <span id="state">2</span></p>
  <hamur-number-field id="price">
    <hamur-number-field-group class="nf-group">
      <hamur-number-field-decrement>
        <button type="button" class="button" aria-label="Lower the price">−</button>
      </hamur-number-field-decrement>
      <hamur-number-field-control>
        <input class="input nf-input" aria-label="Price" />
      </hamur-number-field-control>
      <hamur-number-field-increment>
        <button type="button" class="button" aria-label="Raise the price">+</button>
      </hamur-number-field-increment>
    </hamur-number-field-group>
  </hamur-number-field>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/number-field')
      const document = webDocument(el)

      // The value, the step and the format are numbers and objects, so they are properties.
      const quantity = document.querySelector('#quantity')
      quantity.value = 2
      quantity.addEventListener('valuechange', (event) => {
        document.querySelector('#state').textContent = event.detail.value ?? 'empty'
      })
      Object.assign(document.querySelector('#price'), {
        value: 19.99,
        step: 0.5,
        locale: 'en-US',
        format: { style: 'currency', currency: 'USD' },
      })
    })()
  },
})
