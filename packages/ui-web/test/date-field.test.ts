import { afterEach } from 'vitest'
import '../src/date-field/index'
import { describeSegmentFieldForm } from './segment-field-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeSegmentFieldForm({
  id: 'date-field',
  initial: '2026-11-07',
  typed: '01022027',
  value: '2027-01-02',
})
