import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Meeting</label></hamur-field-label>
  <hamur-date-time-field class="date-field" locale="en-US" today="2026-11-07">
    <hamur-date-time-field-input class="date-field-input"></hamur-date-time-field-input>
    <hamur-date-time-field-clear
      ><button class="date-field-clear">×</button></hamur-date-time-field-clear
    >
  </hamur-date-time-field>
  <p class="muted">Value: <span id="meeting-value">none</span></p>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/date-time-field')
      const document = webDocument(el)

      const output = document.getElementById('meeting-value')
      document.querySelector('hamur-date-time-field').addEventListener('valuechange', (event) => {
        output.textContent = event.detail.value ?? 'none'
      })
    })()
  },
})
