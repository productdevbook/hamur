import { describe, expect, it, onTestFinished } from 'vitest'
import { Avatar } from '@base-ui/react/avatar'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { holdAnimation } from '../neutral/heldAnimation'
import { frames, perform } from '../neutral/timing'

const image = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9" fill="${fill}"/></svg>`,
  )}`

/** Holds every preload until the test loads the last one asked for. */
function holdPreloads() {
  const requests: { onload: (() => void) | null }[] = []
  const Original = window.Image
  window.Image = function FakeImage() {
    const request = { complete: false, naturalWidth: 0, onload: null, onerror: null, src: '' }
    requests.push(request)
    return request
  } as unknown as typeof window.Image
  onTestFinished(() => {
    window.Image = Original
  })
  return () => perform(() => requests.at(-1)!.onload!())
}

describe('<Avatar.Image /> exit', () => {
  const { render } = createRenderer()

  function Person(props: { src: string }) {
    return (
      <Avatar.Root>
        <Avatar.Image data-testid="image" src={props.src} />
        <Avatar.Fallback>AB</Avatar.Fallback>
      </Avatar.Root>
    )
  }

  it('keeps the loaded image when the status listener changes', async () => {
    const load = holdPreloads()
    function Profile({ notify }: { notify: (status: string) => void }) {
      return (
        <Avatar.Root>
          <Avatar.Image data-testid="image" src={image('red')} onLoadingStatusChange={notify} />
          <Avatar.Fallback>AB</Avatar.Fallback>
        </Avatar.Root>
      )
    }
    const { setProps } = await render(<Profile notify={() => {}} />)
    await load()
    await waitFor(() => expect(screen.getByTestId('image')).toBeVisible())
    const updates: string[] = []
    await setProps({ notify: (status: string) => updates.push(status) })
    await frames(2)
    expect(updates).toEqual([])
    expect(screen.getByTestId('image')).toBeVisible()
  })

  it('stays when its new source loads while the old image exits', async () => {
    const finish = holdAnimation('[data-ending-style]')
    const load = holdPreloads()
    const { setProps } = await render(<Person src={image('red')} />)
    await load()
    await waitFor(() => {
      expect(screen.queryByTestId('image')).not.toBe(null)
    })
    await setProps({ src: image('blue') })
    await waitFor(() => {
      expect(screen.getByTestId('image')).toHaveAttribute('data-ending-style')
    })
    await frames(2)
    await load()
    await waitFor(() => {
      expect(screen.getByTestId('image')).not.toHaveAttribute('data-ending-style')
    })
    await perform(finish)
    await frames(2)
    expect(screen.getByTestId('image')).toBeVisible()
  })
})
