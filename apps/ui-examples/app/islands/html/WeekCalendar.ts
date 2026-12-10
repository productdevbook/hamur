import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-week-calendar
  class="calendar"
  locale="en-US"
  today="2026-11-11"
  aria-label="Reporting week"
  value="2026-11-11"
>
  <div class="calendar-header">
    <hamur-week-calendar-prev-button
      ><button class="calendar-nav">‹</button></hamur-week-calendar-prev-button
    >
    <hamur-week-calendar-heading class="calendar-heading"></hamur-week-calendar-heading>
    <hamur-week-calendar-next-button
      ><button class="calendar-nav">›</button></hamur-week-calendar-next-button
    >
  </div>
  <hamur-week-calendar-grid><table class="calendar-grid"></table></hamur-week-calendar-grid>
</hamur-week-calendar>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/week-calendar')
      const document = webDocument(el)

      // The grid renders its own rows; the example's classes go on the elements it renders.
      const CLASSES = {
        'week-calendar-header-cell': 'calendar-weekday',
        'week-calendar-cell': 'calendar-cell',
        'week-calendar-day': 'calendar-day',
        'week-calendar-week-number-header-cell': 'calendar-weekday',
        'week-calendar-row': 'week-calendar-row',
        'week-calendar-week-number': 'week-calendar-number',
      }
      const root = document.querySelector('hamur-week-calendar')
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
