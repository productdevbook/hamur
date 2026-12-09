import { afterEach } from 'vitest'
import '../src/month-range-picker/index'
import { describeRangePickerForm } from './picker-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeRangePickerForm({
  id: 'month-range-picker',
  initial: { start: '2026-03', end: '2026-06' },
  typed: ['012027', '042027'],
  value: { start: '2027-01', end: '2027-04' },
})
