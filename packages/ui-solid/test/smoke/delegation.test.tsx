import { Portal } from '@solidjs/web'
import { render } from '@solidjs/testing-library'

// BN-195 question 4: does a delegated handler's stopPropagation stop `dom`'s native document
// listeners? `dom` listens on `document` in the capture phase for pointer and click presses
// (outside press) and in the bubble phase for Escape (`keydown`).

describe('delegated handler and native document listeners', () => {
  type Place = 'root' | 'portal' | 'nested root'
  const places: Place[] = ['root', 'portal', 'nested root']
  const eventTypes = ['click', 'keydown', 'pointerdown'] as const

  let log: string[] = []
  let stop = false
  const cleanups: Array<() => void> = []

  function listen(type: string, capture: boolean) {
    const listener = () => log.push(`document ${capture ? 'capture' : 'bubble'}`)
    document.addEventListener(type, listener, capture)
    cleanups.push(() => document.removeEventListener(type, listener, capture))
  }

  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => cleanup())
    log = []
    stop = false
  })

  function mount() {
    const handler = (name: string) => (event: Event) => {
      log.push(`${name} handler`)
      if (stop) {
        event.stopPropagation()
      }
    }
    for (const type of eventTypes) {
      listen(type, true)
      listen(type, false)
    }

    const view = render(() => (
      <div onClick={handler('outer')} onKeyDown={handler('outer')} onPointerDown={handler('outer')}>
        <button
          id="root-target"
          onClick={handler('root')}
          onKeyDown={handler('root')}
          onPointerDown={handler('root')}
        />
        <Portal>
          <button
            id="portal-target"
            onClick={handler('portal')}
            onKeyDown={handler('portal')}
            onPointerDown={handler('portal')}
          />
        </Portal>
        <div id="nested-host" />
      </div>
    ))
    const nested = render(
      () => (
        <button
          id="nested-target"
          onClick={handler('nested')}
          onKeyDown={handler('nested')}
          onPointerDown={handler('nested')}
        />
      ),
      {
        container: view.container.querySelector('#nested-host') as HTMLElement,
        baseElement: view.container,
      },
    )
    return () => nested.unmount()
  }

  function dispatch(place: Place, type: string) {
    const id = { root: 'root-target', portal: 'portal-target', 'nested root': 'nested-target' }[
      place
    ]
    document.getElementById(id)!.dispatchEvent(new Event(type, { bubbles: true, composed: true }))
  }

  const rows = places.flatMap((place) => eventTypes.map((type) => ({ place, type })))

  it.each(rows)(
    'lets a $type from the $place reach the document bubble listener when no handler stops it',
    ({ place, type }) => {
      const unmount = mount()
      dispatch(place, type)
      unmount()

      const handlers =
        place === 'root'
          ? ['root handler', 'outer handler']
          : place === 'portal'
            ? ['portal handler', 'outer handler']
            : ['nested handler', 'outer handler']
      expect(log).toEqual(['document capture', ...handlers, 'document bubble'])
    },
  )

  it.each(rows)(
    'keeps a $type from the $place away from the document bubble listener when the handler stops it, and not away from the capture listener',
    ({ place, type }) => {
      const unmount = mount()
      stop = true
      dispatch(place, type)
      unmount()

      const target = place === 'nested root' ? 'nested' : place
      expect(log).toEqual(['document capture', `${target} handler`])
    },
  )
})
