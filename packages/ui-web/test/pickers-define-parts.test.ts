import { describe, expect, it } from 'vitest'
import '../src/date-picker/index'
import '../src/date-range-picker/index'
import '../src/month-picker/index'
import '../src/month-range-picker/index'
import '../src/year-picker/index'
import '../src/year-range-picker/index'

describe('a picker entry', () => {
  it.each(['prev-button', 'next-button', 'heading', 'grid', 'month-grid', 'year-grid'])(
    'defines hamur-calendar-%s, which its popup renders',
    (part) => {
      expect(customElements.get(`hamur-calendar-${part}`)).toBeDefined()
    },
  )
})
