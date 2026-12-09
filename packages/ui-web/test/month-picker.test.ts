import { afterEach } from 'vitest'
import '../src/month-picker/index'
import { describePickerForm } from './picker-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describePickerForm({ id: 'month-picker', initial: '2026-11', typed: '012027', value: '2027-01' })
