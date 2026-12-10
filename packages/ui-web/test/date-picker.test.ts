import { afterEach } from 'vitest'
import '../src/date-picker/index'
import { describePickerForm } from './picker-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describePickerForm({
  id: 'date-picker',
  initial: '2026-11-07',
  typed: '01022027',
  value: '2027-01-02',
})
