import { afterEach } from 'vitest'
import '../src/year-field/index'
import { describeSegmentFieldForm } from './segment-field-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeSegmentFieldForm({
  id: 'year-field',
  initial: '2026',
  typed: '2027',
  value: '2027',
})
