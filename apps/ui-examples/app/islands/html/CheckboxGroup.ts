import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-checkbox-group class="stack" id="fruits">
    <label class="row">
      <hamur-checkbox class="checkbox" parent>
        <hamur-checkbox-indicator class="checkbox-indicator"
          ><span class="checkbox-check">✓</span><span class="checkbox-dash">–</span></hamur-checkbox-indicator
        >
      </hamur-checkbox>
      All fruit
    </label>
    <label class="row nested">
      <hamur-checkbox class="checkbox" value="apple">
        <hamur-checkbox-indicator class="checkbox-indicator">✓</hamur-checkbox-indicator>
      </hamur-checkbox>
      apple
    </label>
    <label class="row nested">
      <hamur-checkbox class="checkbox" value="banana">
        <hamur-checkbox-indicator class="checkbox-indicator">✓</hamur-checkbox-indicator>
      </hamur-checkbox>
      banana
    </label>
    <label class="row nested">
      <hamur-checkbox class="checkbox" value="cherry">
        <hamur-checkbox-indicator class="checkbox-indicator">✓</hamur-checkbox-indicator>
      </hamur-checkbox>
      cherry
    </label>
  </hamur-checkbox-group>
  <p class="muted">Selected: <span id="state">banana</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/checkbox')
      await import('@hamur/ui-web/checkbox-group')
      const document = webDocument(el)

      const group = document.querySelector('#fruits')
      // Arrays have no attribute form: these properties are set before the first change.
      group.allValues = ['apple', 'banana', 'cherry']
      group.value = ['banana']
      group.addEventListener('valuechange', (event) => {
        document.querySelector('#state').textContent = event.detail.value.join(', ') || 'none'
      })
    })()
  },
})
