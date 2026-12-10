import { afterEach } from 'vitest'
import '../src/date-range-picker/index'
import { describeRangePickerForm } from './picker-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeRangePickerForm({
  id: 'date-range-picker',
  initial: { start: '2026-11-03', end: '2026-11-06' },
  typed: ['01022027', '01052027'],
  value: { start: '2027-01-02', end: '2027-01-05' },
})
