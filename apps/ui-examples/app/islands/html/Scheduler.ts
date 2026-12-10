import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-scheduler
  class="scheduler"
  locale="en-US"
  today="2026-11-10"
  now="2026-11-10T10:40"
  min-time="08:00"
  max-time="15:00"
>
  <div class="scheduler-toolbar">
    <hamur-scheduler-prev-button>
      <button class="button button-square">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6" /></svg>
      </button>
    </hamur-scheduler-prev-button>
    <hamur-scheduler-today-button><button class="button">Today</button></hamur-scheduler-today-button>
    <hamur-scheduler-next-button>
      <button class="button button-square">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" /></svg>
      </button>
    </hamur-scheduler-next-button>
    <hamur-scheduler-heading class="scheduler-heading"></hamur-scheduler-heading>
  </div>
  <hamur-scheduler-grid class="scheduler-grid"></hamur-scheduler-grid>
</hamur-scheduler>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/scheduler')
      const document = webDocument(el)

      const root = document.querySelector('hamur-scheduler')
      root.events = [
        { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
        {
          id: 'design',
          title: 'Design review',
          start: '2026-11-10T09:00',
          end: '2026-11-10T10:30',
        },
        { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
        { id: 'lunch', title: 'Lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
        { id: 'one-on-one', title: '1:1', start: '2026-11-12T11:00', end: '2026-11-12T11:30' },
        {
          id: 'offsite',
          title: 'Team offsite',
          start: '2026-11-13',
          end: '2026-11-14',
          allDay: true,
        },
      ]
      // A move or a resize is a request: the app writes the events back.
      root.addEventListener('eventchange', (event) => {
        const change = event.detail.value
        root.events = root.events.map((entry: { id: string }) =>
          entry.id === change.id ? { ...entry, start: change.start, end: change.end } : entry,
        )
      })

      // The Grid renders its own rows; the example's classes go on what it renders.
      const CLASSES = {
        'scheduler-grid-row': 'scheduler-row',
        'scheduler-header-cell': 'scheduler-header-cell',
        'scheduler-row-header': 'scheduler-row-header',
        'scheduler-slot': 'scheduler-slot',
        'scheduler-event': 'scheduler-event',
        'scheduler-placeholder': 'scheduler-placeholder',
        'scheduler-now-indicator': 'scheduler-now',
      }
      const grid = root.querySelector('hamur-scheduler-grid')
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of grid.querySelectorAll(`[data-slot="${slot}"]`))
            part.classList.add(...names.split(' '))
        for (const cell of grid.querySelectorAll('[data-slot="scheduler-slot"]:not([start])'))
          cell.classList.add('scheduler-all-day')
      }
      new MutationObserver(style).observe(grid, {
        subtree: true,
        childList: true,
        attributeFilter: ['data-slot'],
      })
      style()
    })()
  },
})
