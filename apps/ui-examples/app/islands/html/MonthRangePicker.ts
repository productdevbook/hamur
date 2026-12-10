import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Billing period</label></hamur-field-label>
  <hamur-month-range-picker locale="en-US" today="2026-11-07">
    <hamur-month-range-picker-control class="date-field date-picker-control">
      <hamur-month-range-picker-input type="start" class="date-field-input date-range-picker-input"></hamur-month-range-picker-input>
      <hamur-month-range-picker-separator class="date-range-picker-separator">–</hamur-month-range-picker-separator>
      <hamur-month-range-picker-input type="end" class="date-field-input date-range-picker-input"></hamur-month-range-picker-input>
      <hamur-month-range-picker-clear><button class="date-field-clear">×</button></hamur-month-range-picker-clear>
      <hamur-month-range-picker-trigger><button class="date-picker-trigger"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" /></svg></button></hamur-month-range-picker-trigger>
    </hamur-month-range-picker-control>
    <hamur-month-range-picker-portal>
      <hamur-month-range-picker-positioner side-offset="8">
        <hamur-month-range-picker-popup class="popover date-picker-popup">
          <hamur-month-range-picker-calendar class="calendar">
          <div class="calendar-header">
            <hamur-calendar-prev-button><button class="calendar-nav">‹</button></hamur-calendar-prev-button>
            <hamur-calendar-heading class="calendar-heading"></hamur-calendar-heading>
            <hamur-calendar-next-button><button class="calendar-nav">›</button></hamur-calendar-next-button>
          </div>
          <hamur-calendar-month-grid><table class="calendar-grid"></table></hamur-calendar-month-grid>
          <hamur-calendar-year-grid><table class="calendar-grid"></table></hamur-calendar-year-grid>
          </hamur-month-range-picker-calendar>
          <hamur-month-range-picker-close><button class="button date-picker-close">Close</button></hamur-month-range-picker-close>
        </hamur-month-range-picker-popup>
      </hamur-month-range-picker-positioner>
    </hamur-month-range-picker-portal>
  </hamur-month-range-picker>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/month-range-picker')
      const document = webDocument(el)

      // The grids render their own rows inside the popup; the example's classes go on what they render.
      const CLASSES = {
        'month-range-calendar-cell': 'calendar-cell calendar-period-cell',
        'month-range-calendar-month': 'calendar-period',
        'month-range-calendar-year': 'calendar-period',
      }
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of document.querySelectorAll(
            `hamur-month-range-picker-popup [data-slot="${slot}"]`,
          ))
            part.classList.add(...names.split(' '))
      }
      new MutationObserver(style).observe(document.body, {
        subtree: true,
        childList: true,
        attributeFilter: ['data-slot'],
      })
      style()
    })()
  },
})
