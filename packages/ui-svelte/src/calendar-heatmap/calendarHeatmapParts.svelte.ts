import { calendarHeatmapModel } from '@hamur/ui-dom/calendar-heatmap'
import { useDirection } from '../internals/direction.svelte'
import { useIdScope } from '../internals/internals.svelte'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

const MISSING =
  'Base UI: CalendarHeatmapRootContext is missing. CalendarHeatmap parts must be placed within <CalendarHeatmap.Root>.'

/** The instance of the heatmap the part is placed in, or the error a part outside a Root throws. */
export function useCalendarHeatmapInstance() {
  const instance = useInstance('calendar-heatmap')
  if (!instance) throw new Error(MISSING)
  return instance
}

export const selectCalendarHeatmapModel = (state: unknown, options: unknown) =>
  calendarHeatmapModel(state, options)

/** The options the Root fills from its context: the text direction. */
export function useCalendarHeatmapRootOptions(uid: string) {
  useIdScope(uid)
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

/**
 * A part rendered once per key: its `$props.id()` is its key, and a LegendItem's is its level, so
 * the id the Cells point to is the same on the server and after a client-only render.
 */
export function useCalendarHeatmapKeyed(slotProps: () => Props, rest: () => Props, uid: string) {
  useCalendarHeatmapInstance()
  return {
    slot: () => {
      const props = slotProps()
      return { ...props, key: 'level' in props ? String(props.level) : uid }
    },
    rest,
  }
}
