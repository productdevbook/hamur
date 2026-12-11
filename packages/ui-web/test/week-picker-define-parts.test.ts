import { describe, expect, it } from 'vitest'
import '../src/week-picker/index'

describe('the week picker entry', () => {
  it.each(['prev-button', 'next-button', 'heading', 'grid'])(
    'defines hamur-week-calendar-%s, which its popup renders',
    (part) => {
      expect(customElements.get(`hamur-week-calendar-${part}`)).toBeDefined()
    },
  )
})
