import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-month-calendar
  class="calendar"
  locale="en-US"
  today="2026-11-07"
  aria-label="Billing month"
  value="2026-11"
>
  <div class="calendar-header">
    <hamur-month-calendar-prev-button
      ><button class="calendar-nav">‹</button></hamur-month-calendar-prev-button
    >
    <div class="calendar-caption">
      <hamur-month-calendar-heading class="calendar-heading"></hamur-month-calendar-heading>
      <hamur-month-calendar-view-trigger>
        <button class="calendar-view-trigger">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </button>
      </hamur-month-calendar-view-trigger>
    </div>
    <hamur-month-calendar-next-button
      ><button class="calendar-nav">›</button></hamur-month-calendar-next-button
    >
  </div>
  <hamur-month-calendar-month-grid
    ><table class="calendar-grid"></table
  ></hamur-month-calendar-month-grid>
  <hamur-month-calendar-year-grid
    ><table class="calendar-grid"></table
  ></hamur-month-calendar-year-grid>
</hamur-month-calendar>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/month-calendar')
      const document = webDocument(el)

      // The grid renders its own rows; the example's classes go on the elements it renders.
      const CLASSES = {
        'month-calendar-cell': 'calendar-cell calendar-period-cell',
        'month-calendar-month': 'calendar-period',
        'month-calendar-year': 'calendar-period',
      }
      const root = document.querySelector('hamur-month-calendar')
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of root.querySelectorAll(`[data-slot="${slot}"]`))
            part.classList.add(...names.split(' '))
      }
      new MutationObserver(style).observe(root, {
        subtree: true,
        childList: true,
        attributeFilter: ['data-slot'],
      })
      style()
    })()
  },
})
