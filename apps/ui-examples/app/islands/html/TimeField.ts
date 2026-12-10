import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Start time</label></hamur-field-label>
  <hamur-time-field class="date-field" locale="en-US" today="2026-11-07" hour-cycle="12">
    <hamur-time-field-input class="date-field-input"></hamur-time-field-input>
    <hamur-time-field-clear><button class="date-field-clear">×</button></hamur-time-field-clear>
  </hamur-time-field>
</hamur-field>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/time-field')
    })()
  },
})
