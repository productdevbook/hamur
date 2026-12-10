import { createEffect, createRenderEffect, createSignal, flush, onSettled } from 'solid-js'
import { render } from '@solidjs/testing-library'

// BN-195 question 2: what runs when, against the element's attachment, in the first render().

describe('first render', () => {
  function mountPair(log: string[]) {
    let parentElement: HTMLElement | undefined
    let childElement: HTMLElement | undefined
    const state = (element: HTMLElement | undefined) =>
      element === undefined ? 'unset' : element.isConnected ? 'attached' : 'detached'

    function Child() {
      createRenderEffect(
        () => 1,
        () => {
          log.push(
            `child renderEffect, parent ${state(parentElement)}, self ${state(childElement)}`,
          )
        },
      )
      createEffect(
        () => 1,
        () => {
          log.push(`child effect, parent ${state(parentElement)}, self ${state(childElement)}`)
        },
      )
      onSettled(() => {
        log.push(`child settled, parent ${state(parentElement)}, self ${state(childElement)}`)
      })
      return (
        <span
          ref={(element) => {
            childElement = element
            log.push(`child ref, parent ${state(parentElement)}, self ${state(childElement)}`)
          }}
        />
      )
    }

    function Parent() {
      createRenderEffect(
        () => 1,
        () => {
          log.push(`parent renderEffect, self ${state(parentElement)}`)
        },
      )
      createEffect(
        () => 1,
        () => {
          log.push(`parent effect, self ${state(parentElement)}`)
        },
      )
      onSettled(() => {
        log.push(`parent settled, self ${state(parentElement)}`)
      })
      return (
        <div
          ref={(element) => {
            parentElement = element
            log.push(`parent ref, self ${state(parentElement)}`)
          }}
        >
          <Child />
        </div>
      )
    }

    render(() => <Parent />)
    log.push('render returned')
  }

  it('runs render-effect applies before attachment, and effect applies and onSettled after it', () => {
    const log: string[] = []
    mountPair(log)

    expect(log).toEqual([
      'parent renderEffect, self unset',
      'parent ref, self detached',
      'child renderEffect, parent detached, self unset',
      'child ref, parent detached, self detached',
      'parent effect, self attached',
      'child effect, parent attached, self attached',
      'parent settled, self attached',
      'child settled, parent attached, self attached',
      'render returned',
    ])
  })

  it('has run every apply by the time render() returns, with no flush()', () => {
    const log: string[] = []
    mountPair(log)
    const before = log.length
    flush()
    expect(log).toHaveLength(before)
    expect(log.at(-1)).toBe('render returned')
  })

  it('runs applies in creation order, so a parent that creates its child first runs the child first', () => {
    const log: string[] = []

    function Child(props: { name: string }) {
      createRenderEffect(
        () => 1,
        () => {
          log.push(`${props.name} renderEffect`)
        },
      )
      createEffect(
        () => 1,
        () => {
          log.push(`${props.name} effect`)
        },
      )
      onSettled(() => {
        log.push(`${props.name} settled`)
      })
      return <span />
    }

    function Parent() {
      // JSX is created where it is written: the child is created before the parent's own effects.
      const child = <Child name="child" />
      createRenderEffect(
        () => 1,
        () => {
          log.push('parent renderEffect')
        },
      )
      createEffect(
        () => 1,
        () => {
          log.push('parent effect')
        },
      )
      onSettled(() => {
        log.push('parent settled')
      })
      return <div>{child}</div>
    }

    render(() => <Parent />)

    expect(log).toEqual([
      'child renderEffect',
      'parent renderEffect',
      'child effect',
      'parent effect',
      'child settled',
      'parent settled',
    ])
  })

  it('runs effect applies in creation order, parent first, when an update reaches both', () => {
    const log: string[] = []
    const [count, setCount] = createSignal(0)

    function Child() {
      createEffect(count, (value) => {
        log.push(`child effect ${value}`)
      })
      return <span />
    }

    function Parent() {
      createEffect(count, (value) => {
        log.push(`parent effect ${value}`)
      })
      return (
        <div>
          <Child />
        </div>
      )
    }

    render(() => <Parent />)
    log.length = 0
    setCount(1)
    flush()

    expect(log).toEqual(['parent effect 1', 'child effect 1'])
  })
})
