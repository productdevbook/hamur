import { afterEach, expect, it } from 'vitest'
import {
  AvailabilityGrid,
  AvailabilityGridGrid,
  AvailabilityGridGridBody,
  AvailabilityGridGridRow,
  AvailabilityGridCell,
} from '../../react/availability-grid.tsx'
import { slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('shows a selected time slot in the grid', async () => {
  await render(
    <AvailabilityGrid
      days={[1]}
      minTime="09:00"
      maxTime="10:00"
      slotDuration={60}
      defaultValue={[{ day: 1, start: '09:00', end: '10:00' }]}
    >
      <AvailabilityGridGrid>
        <AvailabilityGridGridBody>
          <AvailabilityGridGridRow>
            <AvailabilityGridCell day={1} time="09:00" />
          </AvailabilityGridGridRow>
        </AvailabilityGridGridBody>
      </AvailabilityGridGrid>
    </AvailabilityGrid>,
  )
  const cell = slot('availability-grid-cell')!
  expect(cell.tagName).toBe('TD')
  expect(cell.hasAttribute('data-selected')).toBe(true)
  expect(cell.classList.contains('data-selected:bg-primary!')).toBe(true)
})
