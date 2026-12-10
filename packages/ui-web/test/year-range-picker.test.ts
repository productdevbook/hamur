import { afterEach } from 'vitest'
import '../src/year-range-picker/index'
import { describeRangePickerForm } from './picker-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeRangePickerForm({
  id: 'year-range-picker',
  initial: { start: '2024', end: '2026' },
  typed: ['2027', '2029'],
  value: { start: '2027', end: '2029' },
})
