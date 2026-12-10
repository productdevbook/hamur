import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Stay</label></hamur-field-label>
  <hamur-date-range-picker locale="en-US" today="2026-11-07">
    <hamur-date-range-picker-control class="date-field date-picker-control">
      <hamur-date-range-picker-input type="start" class="date-field-input date-range-picker-input"></hamur-date-range-picker-input>
      <hamur-date-range-picker-separator class="date-range-picker-separator">–</hamur-date-range-picker-separator>
      <hamur-date-range-picker-input type="end" class="date-field-input date-range-picker-input"></hamur-date-range-picker-input>
      <hamur-date-range-picker-clear><button class="date-field-clear">×</button></hamur-date-range-picker-clear>
      <hamur-date-range-picker-trigger><button class="date-picker-trigger"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" /></svg></button></hamur-date-range-picker-trigger>
    </hamur-date-range-picker-control>
    <hamur-date-range-picker-portal>
      <hamur-date-range-picker-positioner side-offset="8">
        <hamur-date-range-picker-popup class="popover date-picker-popup">
          <hamur-date-range-picker-calendar class="calendar">
          <div class="calendar-header">
            <hamur-calendar-prev-button><button class="calendar-nav">‹</button></hamur-calendar-prev-button>
            <hamur-calendar-heading class="calendar-heading"></hamur-calendar-heading>
            <hamur-calendar-next-button><button class="calendar-nav">›</button></hamur-calendar-next-button>
          </div>
          <hamur-calendar-grid><table class="calendar-grid"></table></hamur-calendar-grid>
          </hamur-date-range-picker-calendar>
          <hamur-date-range-picker-close><button class="button date-picker-close">Close</button></hamur-date-range-picker-close>
        </hamur-date-range-picker-popup>
      </hamur-date-range-picker-positioner>
    </hamur-date-range-picker-portal>
  </hamur-date-range-picker>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/date-range-picker')
      const document = webDocument(el)

      // The grids render their own rows inside the popup; the example's classes go on what they render.
      const CLASSES = {
        'range-calendar-header-cell': 'calendar-weekday',
        'range-calendar-cell': 'calendar-cell',
        'range-calendar-day': 'calendar-day',
      }
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of document.querySelectorAll(
            `hamur-date-range-picker-popup [data-slot="${slot}"]`,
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
