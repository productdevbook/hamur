import { flushSync, mount, tick, unmount } from 'svelte'
import { beforeAll, describe, expect, it } from 'vitest'
import { defineVoiceRecorderTakeSuite } from '../../../tests/ui/src/voice-recorder/take'
import VoiceRecorderFixture from './fixtures/VoiceRecorderFixture.svelte'
import VoiceRecorderTake from './fixtures/VoiceRecorderTake.svelte'

const TAKE = {
  file: new File(['a'], 'take.webm', { type: 'audio/webm' }),
  duration: 2,
  peaks: [0.2, 0.8],
}

beforeAll(() => {
  Object.assign(URL, { createObjectURL: () => 'blob:take', revokeObjectURL: () => {} })
})

describe('VoiceRecorder', () => {
  it("renders the input last, both times, the bars and the recording's audio in a Field", async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(VoiceRecorderFixture, { target: container, props: { take: TAKE } })
    flushSync()
    await tick()
    const root = container.querySelector<HTMLElement>('[data-testid="root"]')!
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(root.lastElementChild).toBe(input)
    expect(input.name).toBe('message')
    expect(root.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id)
    expect(container.querySelector('button')!.getAttribute('aria-label')).toBe(
      'Record voice message',
    )
    const time = container.querySelector('[data-testid="time"]')!
    expect(time.children).toHaveLength(2)
    expect(time.children[0].textContent).toContain('recorded')
    expect(time.children[1].textContent).toContain('0:02')
    expect(container.querySelectorAll('rect')).toHaveLength(48)
    expect(container.querySelector('audio')?.getAttribute('src')).toBe('blob:take')
    expect(container.querySelector('[data-testid="error"]')).toBeNull()
    unmount(app)
    container.remove()
  })
})

defineVoiceRecorderTakeSuite('Svelte', {
  async mount() {
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(VoiceRecorderTake, { target: container })
    flushSync()
    await tick()
    return {
      container,
      unmount() {
        unmount(app)
        container.remove()
      },
    }
  },
  async act(change) {
    change()
    flushSync()
    await tick()
  },
})
