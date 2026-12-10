import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import * as encoder from '../../../../packages/ui-core/src/qr-code'
import { Controlled, Levels, QuietZone, URL_VALUE } from './fixtures'

// Every adapter imports core's `qr-code.ts` through its package name, which resolves to this file.
vi.mock('../../../../packages/ui-core/src/qr-code', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../../packages/ui-core/src/qr-code')>()
  return { ...original, encodeQrCode: vi.fn(original.encodeQrCode) }
})

/**
 * Row 5 of decision 58 (`docs/design/log/qr-code.md`): each Root memoises its matrix on `value`,
 * `errorCorrection`, `boostErrorCorrection` and `minVersion`. Kept apart from `QrCode.test.tsx`
 * because the spy is a module mock of core's encoder, which applies to the whole file.
 */
describe('<QrCode /> encoding memo', () => {
  const { render } = createRenderer()
  const encode = vi.mocked(encoder.encodeQrCode)

  it('encodes the value on mount', async () => {
    encode.mockClear()
    await render(<Levels />)

    expect(encode).toHaveBeenCalled()
    expect(encode.mock.calls.map((call) => call[0])).toEqual(encode.mock.calls.map(() => URL_VALUE))
  })

  it('does not re-encode for new labels', async () => {
    const { setProps } = await render(<Levels rootProps={{ labels: { frame: 'A {value}' } }} />)
    encode.mockClear()

    await setProps({ rootProps: { labels: { frame: 'B {value}' } } })

    expect(screen.getByTestId('frame')).toHaveAttribute('aria-label', `B ${URL_VALUE}`)
    expect(encode).not.toHaveBeenCalled()
  })

  it('does not re-encode for a new quietZone', async () => {
    const { setProps } = await render(<QuietZone quietZone={4} />)
    encode.mockClear()

    await setProps({ quietZone: 1 })

    expect(screen.getByTestId('frame').getAttribute('viewBox')).toBe('0 0 27 27')
    expect(encode).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'errorCorrection', props: { errorCorrection: 'H' } },
    { name: 'boostErrorCorrection', props: { boostErrorCorrection: false } },
    { name: 'minVersion', props: { minVersion: 5 } },
  ])('re-encodes for a new $name', async ({ name, props }) => {
    const { setProps } = await render(<Levels />)
    encode.mockClear()

    await setProps({ rootProps: props })

    expect(encode).toHaveBeenCalled()
    for (const call of encode.mock.calls) {
      expect(call[1][name]).toBe((props as Record<string, unknown>)[name])
    }
  })

  it('re-encodes for a new value', async () => {
    const { user } = await render(<Controlled next="https://example.com/r/43" />)
    encode.mockClear()

    await user.click(screen.getByTestId('change'))

    expect(encode).toHaveBeenCalled()
    expect(encode.mock.calls.map((call) => call[0])).toEqual(
      encode.mock.calls.map(() => 'https://example.com/r/43'),
    )
  })
})
