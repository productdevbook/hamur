import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Reporting week</label></hamur-field-label>
  <hamur-week-picker locale="en-US" today="2026-11-11">
    <hamur-week-picker-trigger>
      <button class="week-picker-trigger">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" /></svg>
        <hamur-week-picker-value class="week-picker-value"></hamur-week-picker-value>
      </button>
    </hamur-week-picker-trigger>
    <hamur-week-picker-portal>
      <hamur-week-picker-positioner side-offset="8">
        <hamur-week-picker-popup class="popover date-picker-popup">
          <hamur-week-picker-calendar class="calendar">
            <div class="calendar-header">
              <hamur-week-calendar-prev-button><button class="calendar-nav">‹</button></hamur-week-calendar-prev-button>
              <hamur-week-calendar-heading class="calendar-heading"></hamur-week-calendar-heading>
              <hamur-week-calendar-next-button><button class="calendar-nav">›</button></hamur-week-calendar-next-button>
            </div>
            <hamur-week-calendar-grid><table class="calendar-grid week-calendar-grid"></table></hamur-week-calendar-grid>
          </hamur-week-picker-calendar>
          <hamur-week-picker-close><button class="button date-picker-close">Close</button></hamur-week-picker-close>
        </hamur-week-picker-popup>
      </hamur-week-picker-positioner>
    </hamur-week-picker-portal>
  </hamur-week-picker>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/week-picker')
      const document = webDocument(el)

      // The grids render their own rows inside the popup; the example's classes go on what they render.
      const CLASSES = {
        'week-calendar-header-cell': 'calendar-weekday',
        'week-calendar-week-number-header-cell': 'calendar-weekday',
        'week-calendar-row': 'week-calendar-row',
        'week-calendar-week-number': 'week-calendar-number',
        'week-calendar-cell': 'week-calendar-cell',
        'week-calendar-day': 'calendar-day',
      }
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of document.querySelectorAll(
            `hamur-week-picker-popup [data-slot="${slot}"]`,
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
