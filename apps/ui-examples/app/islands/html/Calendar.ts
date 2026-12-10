import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-calendar
  class="calendar"
  locale="en-US"
  today="2026-11-07"
  aria-label="Delivery date"
  value="2026-11-12"
>
  <div class="calendar-header">
    <hamur-calendar-prev-button><button class="calendar-nav">‹</button></hamur-calendar-prev-button>
    <hamur-calendar-heading class="calendar-heading"></hamur-calendar-heading>
    <hamur-calendar-next-button><button class="calendar-nav">›</button></hamur-calendar-next-button>
  </div>
  <hamur-calendar-grid><table class="calendar-grid"></table></hamur-calendar-grid>
</hamur-calendar>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/calendar')
      const document = webDocument(el)

      // The grid renders its own rows; the example's classes go on the elements it renders.
      const CLASSES = {
        'calendar-header-cell': 'calendar-weekday',
        'calendar-cell': 'calendar-cell',
        'calendar-day': 'calendar-day',
      }
      const root = document.querySelector('hamur-calendar')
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
