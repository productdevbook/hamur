import { describe, expect, it } from 'vitest'
import { createRenderer, isScrollLocked } from '#test-utils'
import { act, waitFor } from '@mui/internal-test-utils'
import {
  TourDemo,
  byId,
  closeButton,
  isHiddenFromAT,
  openTour,
  popup,
  settle,
  steps,
  trigger,
  waitForClosed,
} from './fixtures'

const TRAPPED = [
  { name: 'true', modal: true },
  { name: "'trap-focus'", modal: 'trap-focus' },
]

const ALL = [...TRAPPED, { name: 'false', modal: false }]

/**
 * `modal` on Tour.Root: what is hidden from assistive technology, where Tab goes, and that no
 * value locks scroll. Decisions 14 and 15, "Modality", and group 9 of the Neutral test suite in
 * `docs/design/log/tour.md`.
 */
describe('<Tour.Root /> prop: modal', () => {
  const { render } = createRenderer()

  it.each(TRAPPED)(
    'hides everything but the popup, the target and the spotlight element with modal $name, and restores it on close',
    async ({ modal }) => {
      const { user } = await render(
        <TourDemo
          steps={steps({ one: { spotlight: '#spot' } })}
          rootProps={{ modal }}
          pageProps={{ spot: true }}
        />,
      )
      await openTour(user)
      await waitFor(() => {
        expect(isHiddenFromAT(byId('before'))).toBe(true)
      })
      expect(isHiddenFromAT(byId('after'))).toBe(true)
      expect(isHiddenFromAT(byId('target-two'))).toBe(true)
      expect(isHiddenFromAT(trigger())).toBe(true)
      expect(isHiddenFromAT(byId('target-one'))).toBe(false)
      expect(isHiddenFromAT(byId('spot'))).toBe(false)
      expect(isHiddenFromAT(popup())).toBe(false)

      await user.click(closeButton())
      await waitForClosed()
      await waitFor(() => {
        expect(isHiddenFromAT(byId('before'))).toBe(false)
      })
      expect(isHiddenFromAT(byId('after'))).toBe(false)
      expect(isHiddenFromAT(byId('target-two'))).toBe(false)
      expect(isHiddenFromAT(trigger())).toBe(false)
    },
  )

  it.each(TRAPPED)(
    'moves the unhidden target with the step with modal $name',
    async ({ modal }) => {
      const { user } = await render(<TourDemo rootProps={{ modal }} />)
      await openTour(user)
      await waitFor(() => {
        expect(isHiddenFromAT(byId('target-two'))).toBe(true)
      })
      expect(isHiddenFromAT(byId('target-one'))).toBe(false)
      await user.click(byId('next'))
      await waitFor(() => {
        expect(isHiddenFromAT(byId('target-one'))).toBe(true)
      })
      expect(isHiddenFromAT(byId('target-two'))).toBe(false)
    },
  )

  it('hides nothing with modal false', async () => {
    const { user } = await render(<TourDemo rootProps={{ modal: false }} />)
    await openTour(user)
    await settle()
    for (const testId of ['before', 'after', 'target-one', 'target-two', 'trigger']) {
      expect(isHiddenFromAT(byId(testId))).toBe(false)
    }
  })

  it.each(ALL)('locks no scroll with modal $name', async ({ modal }) => {
    const html = document.documentElement.getAttribute('style')
    const body = document.body.getAttribute('style')
    const { user } = await render(<TourDemo rootProps={{ modal }} />)
    await openTour(user)
    await settle()
    expect(isScrollLocked()).toBe(false)
    expect(document.documentElement.getAttribute('style')).toBe(html)
    expect(document.body.getAttribute('style')).toBe(body)
  })

  it.each(TRAPPED)(
    'cycles Tab from the popup to the target and back into the popup with modal $name',
    async ({ modal }) => {
      const { user } = await render(<TourDemo rootProps={{ modal }} />)
      await openTour(user)
      await act(async () => closeButton().focus())
      await user.tab()
      expect(byId('target-one')).toHaveFocus()
      await user.tab()
      expect(popup().contains(document.activeElement)).toBe(true)
    },
  )

  it('lets Tab leave the popup for the tabbable after the target with modal false', async () => {
    const { user } = await render(<TourDemo rootProps={{ modal: false }} />)
    await openTour(user)
    await act(async () => closeButton().focus())
    await user.tab()
    expect(byId('target-two')).toHaveFocus()
    expect(popup()).toBeInTheDocument()
  })
})
