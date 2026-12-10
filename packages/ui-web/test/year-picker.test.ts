import { afterEach } from 'vitest'
import '../src/year-picker/index'
import { describePickerForm } from './picker-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describePickerForm({ id: 'year-picker', initial: '2026', typed: '2027', value: '2027' })
