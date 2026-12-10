import { afterEach } from 'vitest'
import '../src/month-field/index'
import { describeSegmentFieldForm } from './segment-field-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeSegmentFieldForm({
  id: 'month-field',
  initial: '2026-11',
  typed: '012027',
  value: '2027-01',
})
