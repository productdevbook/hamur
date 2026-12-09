import { afterEach } from 'vitest'
import '../src/date-time-field/index'
import { describeSegmentFieldForm } from './segment-field-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeSegmentFieldForm({
  id: 'date-time-field',
  attributes: 'hour-cycle="24"',
  initial: '2026-11-07T14:30',
  typed: '010220270930',
  value: '2027-01-02T09:30',
})
