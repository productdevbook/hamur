import { createMemo, createRoot, createSignal, flush } from 'solid-js'
import { isDev, isServer } from '@solidjs/web'
import { diagnosticsAvailable, failOnDiagnostics, takeDiagnostics } from '../diagnostics'

describe('test environment', () => {
  it('resolves the browser and development builds of @solidjs/web', () => {
    expect(isServer).toBe(false)
    expect(isDev).toBe(true)
    expect(diagnosticsAvailable).toBe(true)
  })

  it('compiles JSX with Solid and not with React', () => {
    const element = <p class="solid">text</p>
    expect(element).toBeInstanceOf(HTMLParagraphElement)
    expect((element as HTMLElement).className).toBe('solid')
  })
})

describe('dev diagnostics in setup', () => {
  function writeInMemo() {
    const [source] = createSignal(0)
    const [, setTarget] = createSignal(0)
    let thrown: unknown
    createRoot(() => {
      const memo = createMemo(() => {
        try {
          setTarget(source() + 1)
        } catch (error) {
          thrown = error
        }
        return 1
      })
      memo()
    })
    flush()
    return thrown
  }

  it('collects a signal write in a memo as REACTIVE_WRITE_IN_OWNED_SCOPE', () => {
    const thrown = writeInMemo()
    expect(String(thrown)).toContain('[REACTIVE_WRITE_IN_OWNED_SCOPE]')
    const events = takeDiagnostics()
    expect(events.map((event) => event.code)).toEqual(['REACTIVE_WRITE_IN_OWNED_SCOPE'])
    expect(events[0].severity).toBe('error')
  })

  it('fails a test that leaves a diagnostic behind', () => {
    writeInMemo()
    // This is the check `test/setup.ts` runs after every test.
    expect(() => failOnDiagnostics()).toThrow('[REACTIVE_WRITE_IN_OWNED_SCOPE]')
  })
})
