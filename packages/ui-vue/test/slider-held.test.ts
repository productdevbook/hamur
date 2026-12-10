import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { Slider } from '../src/slider'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

describe('Slider: a controlled value held until the parent rendered', () => {
  it('steps from the latest value in one task, and leaves another slider on the page alone', async () => {
    const a = ref(10)
    const b = ref(50)
    const bRenders = ref(0)
    const slider = (value: typeof a, id: string) =>
      h(
        Slider.Root,
        {
          value: value.value,
          onValueChange: (next: number) => {
            value.value = next
          },
        },
        () =>
          h(Slider.Control, null, () =>
            h(Slider.Track, null, () => h(Slider.Thumb, { 'data-testid': id })),
          ),
      )
    const App = defineComponent(() => () => {
      void bRenders.value
      return [slider(a, 'a'), slider(b, 'b')]
    })
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(App)
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await nextTick()

    const inputOf = (id: string) =>
      container.querySelector(`[data-testid="${id}"] input`) as HTMLInputElement
    const press = (input: HTMLInputElement) =>
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )

    press(inputOf('a'))
    press(inputOf('a'))
    expect(a.value).toBe(12)
    expect(b.value).toBe(50)
    await nextTick()
    await nextTick()
    expect(inputOf('a').value).toBe('12')
    expect(inputOf('b').value).toBe('50')
  })
})
