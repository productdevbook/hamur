import { afterEach } from 'vitest'
import '../src/time-field/index'
import { describeSegmentFieldForm } from './segment-field-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeSegmentFieldForm({
  id: 'time-field',
  attributes: 'hour-cycle="24"',
  initial: '14:30',
  typed: '0930',
  value: '09:30',
})
