import { afterEach, describe, expect, it } from 'vitest'
import '../src/message-thread/index'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('MessageThread web', () => {
  it('has the roles of the article and the heading its other packages render', async () => {
    document.body.innerHTML = `
      <hamur-message-thread locale="en-US" time-zone="UTC">
        <hamur-message-thread-viewport aria-label="Conversation">
          <hamur-message-thread-content>
            <hamur-message-thread-date-separator></hamur-message-thread-date-separator>
            <hamur-message-thread-message message-id="a">
              <hamur-message-thread-author>Ada</hamur-message-thread-author>
              <hamur-message-thread-body>Hello</hamur-message-thread-body>
              <hamur-message-thread-branches branch-count="1"></hamur-message-thread-branches>
            </hamur-message-thread-message>
          </hamur-message-thread-content>
        </hamur-message-thread-viewport>
      </hamur-message-thread>`
    const find = (part: string) => document.querySelector(`hamur-message-thread-${part}`)!
    ;(find('date-separator') as HTMLElement & { date: number }).date = Date.UTC(2026, 0, 5)
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(find('message').getAttribute('role')).toBe('article')
    expect(find('date-separator').getAttribute('role')).toBe('heading')
    expect(find('date-separator').getAttribute('aria-level')).toBe('3')
    expect(find('date-separator').textContent).toBe('Monday, January 5, 2026')
    expect(find('branches').hasAttribute('hidden')).toBe(true)
  })
})
