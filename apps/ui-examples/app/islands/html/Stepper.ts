import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-stepper class="stepper" id="checkout">
  <hamur-stepper-list class="stepper-list" aria-label="Checkout">
    <hamur-stepper-item class="stepper-item" value="address">
      <hamur-stepper-trigger
        ><button type="button" class="stepper-trigger">
          <hamur-stepper-indicator class="stepper-indicator"></hamur-stepper-indicator>
          <hamur-stepper-title class="stepper-title">Address</hamur-stepper-title>
        </button></hamur-stepper-trigger
      >
      <hamur-stepper-separator class="stepper-separator"></hamur-stepper-separator>
    </hamur-stepper-item>
    <hamur-stepper-item class="stepper-item" value="shipping">
      <hamur-stepper-trigger
        ><button type="button" class="stepper-trigger">
          <hamur-stepper-indicator class="stepper-indicator"></hamur-stepper-indicator>
          <hamur-stepper-title class="stepper-title">Shipping</hamur-stepper-title>
        </button></hamur-stepper-trigger
      >
      <hamur-stepper-separator class="stepper-separator"></hamur-stepper-separator>
    </hamur-stepper-item>
    <hamur-stepper-item class="stepper-item" value="payment">
      <hamur-stepper-trigger
        ><button type="button" class="stepper-trigger">
          <hamur-stepper-indicator class="stepper-indicator"></hamur-stepper-indicator>
          <hamur-stepper-title class="stepper-title">Payment</hamur-stepper-title>
        </button></hamur-stepper-trigger
      >
    </hamur-stepper-item>
  </hamur-stepper-list>
  <hamur-stepper-panel class="stepper-panel" value="address"
    >Ship to 12 Analytical Row, London.</hamur-stepper-panel
  >
  <hamur-stepper-panel class="stepper-panel" value="shipping"
    >Standard delivery, three to five days.</hamur-stepper-panel
  >
  <hamur-stepper-panel class="stepper-panel" value="payment"
    >Pay with the card ending in 4242.</hamur-stepper-panel
  >
  <div class="stepper-nav">
    <hamur-stepper-previous><button type="button" class="button">Back</button></hamur-stepper-previous>
    <hamur-stepper-value class="stepper-value"></hamur-stepper-value>
    <hamur-stepper-next><button type="button" class="button">Continue</button></hamur-stepper-next>
  </div>
</hamur-stepper>

<style>
  hamur-stepper,
  hamur-stepper-panel {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/stepper')
      const document = webDocument(el)

      // An Item's and a Panel's `value` attribute is its step; the Root's `value` is a property.
      document.querySelector('#checkout').value = 'address'
    })()
  },
})
