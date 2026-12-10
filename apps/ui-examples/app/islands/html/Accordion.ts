import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-accordion class="accordion" id="faq">
  <hamur-accordion-item class="accordion-item" data-value="what">
    <hamur-accordion-item-header class="accordion-header">
      <hamur-accordion-item-trigger>
        <button class="accordion-trigger">What is Base UI?</button>
      </hamur-accordion-item-trigger>
    </hamur-accordion-item-header>
    <hamur-accordion-item-panel class="accordion-panel">
      <p class="accordion-content">
        A library of unstyled components for design systems and web apps.
      </p>
    </hamur-accordion-item-panel>
  </hamur-accordion-item>
  <hamur-accordion-item class="accordion-item" data-value="start">
    <hamur-accordion-item-header class="accordion-header">
      <hamur-accordion-item-trigger>
        <button class="accordion-trigger">How do I get started?</button>
      </hamur-accordion-item-trigger>
    </hamur-accordion-item-header>
    <hamur-accordion-item-panel class="accordion-panel">
      <p class="accordion-content">
        Install the package for your framework and import the parts you need.
      </p>
    </hamur-accordion-item-panel>
  </hamur-accordion-item>
  <hamur-accordion-item class="accordion-item" data-value="use">
    <hamur-accordion-item-header class="accordion-header">
      <hamur-accordion-item-trigger>
        <button class="accordion-trigger">Can I use it for my project?</button>
      </hamur-accordion-item-trigger>
    </hamur-accordion-item-header>
    <hamur-accordion-item-panel class="accordion-panel">
      <p class="accordion-content">Of course. It is free and open source.</p>
    </hamur-accordion-item-panel>
  </hamur-accordion-item>
</hamur-accordion>

<style>
  hamur-accordion,
  hamur-accordion-item,
  hamur-accordion-item-header,
  hamur-accordion-item-panel {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/accordion')
      const document = webDocument(el)

      // An item's and the root's value can be any value, so it is a property.
      for (const item of document.querySelectorAll('hamur-accordion-item'))
        item.value = item.dataset.value
      document.querySelector('#faq').value = ['what']
    })()
  },
})
