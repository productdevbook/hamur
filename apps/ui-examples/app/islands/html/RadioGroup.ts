import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-radio-group class="stack" id="plan" name="plan">
    <label class="row">
      <hamur-radio class="radio" data-value="free">
        <hamur-radio-indicator class="radio-indicator"></hamur-radio-indicator>
      </hamur-radio>
      free
    </label>
    <label class="row">
      <hamur-radio class="radio" data-value="pro">
        <hamur-radio-indicator class="radio-indicator"></hamur-radio-indicator>
      </hamur-radio>
      pro
    </label>
    <label class="row">
      <hamur-radio class="radio" data-value="team">
        <hamur-radio-indicator class="radio-indicator"></hamur-radio-indicator>
      </hamur-radio>
      team
    </label>
  </hamur-radio-group>
  <label class="row">
    <hamur-checkbox class="checkbox" id="lock">
      <hamur-checkbox-indicator class="checkbox-indicator">✓</hamur-checkbox-indicator>
    </hamur-checkbox>
    Lock the choice
  </label>
  <p class="muted">Plan: <span id="state">pro</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/checkbox')
      await import('@hamur/ui-web/radio')
      await import('@hamur/ui-web/radio-group')
      const document = webDocument(el)

      // A radio's and a group's value can be any value, so it is a property.
      for (const radio of document.querySelectorAll('hamur-radio'))
        radio.value = radio.dataset.value
      const plan = document.querySelector('#plan')
      plan.value = 'pro'
      plan.addEventListener('valuechange', (event) => {
        document.querySelector('#state').textContent = event.detail.value
      })
      document.querySelector('#lock').addEventListener('checkedchange', (event) => {
        plan.readOnly = event.detail.value
      })
    })()
  },
})
