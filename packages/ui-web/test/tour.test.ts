import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/tour/index'
import '../src/select/index'

const STEPS = [
  { id: 'one', target: '#target-one', data: { title: 'Welcome' } },
  { id: 'two', target: '#target-two', data: { title: 'Search' } },
  { id: 'three', target: '#target-three', data: { title: 'Settings' } },
]

const tick = () => new Promise((resolve) => setTimeout(resolve, 30))

afterEach(() => {
  document.body.innerHTML = ''
})

const PARTS = `
  <hamur-tour-trigger><button type="button" id="trigger">Start tour</button></hamur-tour-trigger>
  <hamur-tour-portal>
    <hamur-tour-backdrop id="backdrop"></hamur-tour-backdrop>
    <hamur-tour-spotlight id="spotlight"></hamur-tour-spotlight>
    <hamur-tour-positioner>
      <hamur-tour-popup id="popup">
        <hamur-tour-arrow></hamur-tour-arrow>
        <hamur-tour-title id="title">Tour</hamur-tour-title>
        <hamur-tour-description id="description">About this step</hamur-tour-description>
        <hamur-tour-progress id="progress"></hamur-tour-progress>
        <hamur-tour-previous><button type="button" id="previous"></button></hamur-tour-previous>
        <hamur-tour-next><button type="button" id="next"></button></hamur-tour-next>
        <hamur-tour-skip><button type="button" id="skip"></button></hamur-tour-skip>
        <hamur-tour-close><button type="button" id="close"></button></hamur-tour-close>
      </hamur-tour-popup>
    </hamur-tour-positioner>
  </hamur-tour-portal>`

const PAGE = `
  <style>hamur-tour-popup,hamur-tour-title,hamur-tour-description{display:block}hamur-tour-popup{background:#fff}</style>
  <button type="button" id="before">before</button>
  <button type="button" id="target-one" aria-describedby="hint">Target one</button>
  <button type="button" id="target-two">Target two</button>
  <button type="button" id="target-three">Target three</button>
  <span id="hint">hint</span>
  <button type="button" id="after">after</button>`

async function mount(attributes = '', steps: unknown[] = STEPS, props: object = {}) {
  const container = document.createElement('div')
  container.innerHTML = `${PAGE}<hamur-tour ${attributes}>${PARTS}</hamur-tour>`
  Object.assign(container.querySelector('hamur-tour')!, { steps, ...props })
  document.body.append(container)
  await tick()
  return container
}

const byId = (id: string) => document.getElementById(id) as HTMLElement
const tour = () => document.querySelector('hamur-tour') as HTMLElement & Record<string, any>
const popup = () => byId('popup')
const progress = () => byId('progress')

function spyOn(type: 'openchange' | 'stepchange') {
  const spy = vi.fn()
  tour().addEventListener(type, (event) => {
    const { value, details } = (event as CustomEvent).detail
    spy(value, details)
  })
  return spy
}

async function until(condition: () => boolean) {
  for (let index = 0; index < 100 && !condition(); index += 1) await tick()
  expect(condition()).toBe(true)
}

const isOpen = () => !!popup()?.isConnected && !popup().closest('[hidden]')
const waitForStep = (text: string) => until(() => isOpen() && progress().textContent === text)

async function openTour(text = '1 of 3') {
  await userEvent.click(byId('trigger'))
  await waitForStep(text)
  await until(() => popup().contains(document.activeElement))
}

const isHiddenFromAT = (element: Element) =>
  element.closest('[aria-hidden="true"]') !== null || element.closest('[inert]') !== null

describe('Tour open and close', () => {
  it('shows no Popup while closed', async () => {
    await mount()
    expect(isOpen()).toBe(false)
    await userEvent.click(byId('trigger'))
    await waitForStep('1 of 3')
  })

  it('opens at the first step from the Trigger and focuses the Popup', async () => {
    await mount()
    const onOpenChange = spyOn('openchange')
    await openTour()
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(popup().contains(document.activeElement)).toBe(true)
  })

  it('opens at the first step with default-open', async () => {
    await mount('default-open')
    await waitForStep('1 of 3')
  })

  it('closes with escape-key on Escape and restores the page', async () => {
    await mount()
    await openTour()
    const onOpenChange = spyOn('openchange')
    await userEvent.keyboard('{Escape}')
    await until(() => !isOpen())
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
  })

  it('writes the progress again at the first step when it opens a second time from a later step', async () => {
    await mount()
    await openTour()
    await userEvent.click(byId('next'))
    await waitForStep('2 of 3')
    await userEvent.keyboard('{Escape}')
    await until(() => !isOpen())
    await openTour('1 of 3')
    expect(byId('previous')).toHaveTextContent('Previous')
    expect(byId('next')).toHaveTextContent('Next')
  })

  it('closes from the Close button with close-press and from Skip with skip-press', async () => {
    await mount()
    const onOpenChange = spyOn('openchange')
    await openTour()
    await userEvent.click(byId('close'))
    await until(() => !isOpen())
    await openTour()
    await userEvent.click(byId('skip'))
    await until(() => !isOpen())
    expect(onOpenChange.mock.calls.map((call) => call[1].reason)).toEqual([
      'trigger-press',
      'close-press',
      'trigger-press',
      'skip-press',
    ])
  })
})

describe('Tour Popup', () => {
  it('renders role dialog with tabindex -1, named by the Title and described by the Description', async () => {
    await mount()
    await openTour()
    expect(popup()).toHaveAttribute('role', 'dialog')
    expect(popup()).toHaveAttribute('tabindex', '-1')
    expect(popup()).toHaveAttribute('aria-labelledby', byId('title').id)
    expect(popup()).toHaveAttribute('aria-describedby', byId('description').id)
    expect(popup()).not.toHaveAttribute('aria-modal')
    expect(popup()).toHaveAccessibleName('Tour')
  })

  it('hides the Backdrop and the Spotlight from assistive technology', async () => {
    await mount('', STEPS, { modal: false })
    await openTour()
    expect(byId('backdrop')).toHaveAttribute('aria-hidden', 'true')
    expect(byId('backdrop').style.position).toBe('fixed')
    await until(() => byId('spotlight').getAttribute('aria-hidden') === 'true')
  })

  it('writes the button labels as text, Done on the last step', async () => {
    await mount('', [STEPS[0], STEPS[1]])
    await openTour('1 of 2')
    expect(byId('previous')).toHaveTextContent('Previous')
    expect(byId('next')).toHaveTextContent('Next')
    expect(byId('skip')).toHaveTextContent('Skip tour')
    expect(byId('next')).not.toHaveAttribute('aria-label')
    await userEvent.click(byId('next'))
    await waitForStep('2 of 2')
    expect(byId('next')).toHaveTextContent('Done')
  })

  it('writes data-first and data-last on the Popup and the Progress', async () => {
    await mount()
    await openTour()
    expect(popup()).toHaveAttribute('data-first')
    expect(progress()).toHaveAttribute('data-first')
    expect(popup()).not.toHaveAttribute('data-last')
    await userEvent.click(byId('next'))
    await userEvent.click(byId('next'))
    await waitForStep('3 of 3')
    expect(popup()).toHaveAttribute('data-last')
    expect(popup()).not.toHaveAttribute('data-first')
  })
})

describe('Tour navigation', () => {
  it('moves to the next step with next-press, then back with previous-press', async () => {
    await mount()
    await openTour()
    const onStepChange = spyOn('stepchange')
    await userEvent.click(byId('next'))
    await waitForStep('2 of 3')
    expect(popup()).toHaveAttribute('data-direction', 'next')
    await userEvent.click(byId('previous'))
    await waitForStep('1 of 3')
    expect(popup()).toHaveAttribute('data-direction', 'previous')
    expect(onStepChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
      ['two', 'next-press'],
      ['one', 'previous-press'],
    ])
  })

  it('makes Previous aria-disabled and focusable on the first step, and a press does nothing', async () => {
    await mount()
    await openTour()
    const onStepChange = spyOn('stepchange')
    expect(byId('previous')).toHaveAttribute('aria-disabled', 'true')
    expect(byId('previous')).not.toHaveAttribute('disabled')
    byId('previous').focus()
    expect(byId('previous')).toHaveFocus()
    byId('previous').click()
    await tick()
    expect(onStepChange).not.toHaveBeenCalled()
    expect(progress()).toHaveTextContent('1 of 3')
  })

  it('keeps the step when onStepChange calls cancel()', async () => {
    await mount()
    await openTour()
    tour().onStepChange = (_id: string, details: { cancel(): void }) => details.cancel()
    await userEvent.click(byId('next'))
    await tick()
    expect(progress()).toHaveTextContent('1 of 3')
  })

  it('closes with complete on Done', async () => {
    await mount('', [STEPS[0]])
    await openTour('1 of 1')
    const onOpenChange = spyOn('openchange')
    await userEvent.click(byId('next'))
    await until(() => !isOpen())
    expect(onOpenChange.mock.calls[0][1].reason).toBe('complete')
  })

  it('moves next on ArrowRight and previous on ArrowLeft with reason keyboard', async () => {
    await mount()
    await openTour()
    const onStepChange = spyOn('stepchange')
    await userEvent.keyboard('{ArrowRight}')
    await waitForStep('2 of 3')
    await userEvent.keyboard('{ArrowLeft}')
    await waitForStep('1 of 3')
    expect(onStepChange.mock.calls.map((call) => call[1].reason)).toEqual(['keyboard', 'keyboard'])
  })
})

describe('Tour target', () => {
  it('adds the Description id beside the target’s own token and removes only its own on step change', async () => {
    await mount()
    await openTour()
    const description = byId('description').id
    await until(() => byId('target-one').getAttribute('aria-describedby') === `hint ${description}`)
    await userEvent.click(byId('next'))
    await waitForStep('2 of 3')
    await until(() => byId('target-one').getAttribute('aria-describedby') === 'hint')
    expect(byId('target-two')).toHaveAttribute('aria-describedby', description)
  })

  it('hides everything but the Popup and the target while open, and restores it on close', async () => {
    await mount()
    await openTour()
    await until(() => isHiddenFromAT(byId('before')))
    expect(isHiddenFromAT(byId('after'))).toBe(true)
    expect(isHiddenFromAT(byId('target-two'))).toBe(true)
    expect(isHiddenFromAT(byId('target-one'))).toBe(false)
    expect(isHiddenFromAT(popup())).toBe(false)
    await userEvent.click(byId('close'))
    await until(() => !isOpen())
    await until(() => !isHiddenFromAT(byId('before')))
    expect(isHiddenFromAT(byId('target-two'))).toBe(false)
  })

  it('cycles Tab from the Popup to the target and back into the Popup', async () => {
    await mount()
    await openTour()
    byId('close').focus()
    await userEvent.keyboard('{Tab}')
    expect(byId('target-one')).toHaveFocus()
    await userEvent.keyboard('{Tab}')
    expect(popup().contains(document.activeElement)).toBe(true)
  })

  it('leaves the options of a Select inside the target exposed once it opens, and keeps the tour open when one is chosen', async () => {
    const container = document.createElement('div')
    container.innerHTML = `
      <button type="button" id="outside">outside</button>
      <div id="select-target">
        <hamur-select default-value="apple">
          <hamur-select-trigger><button type="button" id="select-trigger"><hamur-select-value></hamur-select-value></button></hamur-select-trigger>
          <hamur-select-portal>
            <hamur-select-positioner>
              <hamur-select-popup id="select-popup">
                <hamur-select-list>
                  <hamur-select-item value="apple"><hamur-select-item-text>Apple</hamur-select-item-text></hamur-select-item>
                  <hamur-select-item value="pear"><hamur-select-item-text>Pear</hamur-select-item-text></hamur-select-item>
                </hamur-select-list>
              </hamur-select-popup>
            </hamur-select-positioner>
          </hamur-select-portal>
        </hamur-select>
      </div>
      <hamur-tour default-open>${PARTS}</hamur-tour>`
    ;(container.querySelector('hamur-tour') as any).steps = [
      { id: 'pick', target: '#select-target' },
    ]
    document.body.append(container)
    const onOpenChange = spyOn('openchange')
    await waitForStep('1 of 1')
    await until(() => isHiddenFromAT(byId('outside')))
    const portal = document.querySelector('hamur-select-portal')!
    expect(portal).toHaveAttribute('aria-hidden', 'true')

    await userEvent.click(document.querySelector('hamur-select-trigger button')!)
    const pear = () => document.querySelector('hamur-select-item[value="pear"]') as HTMLElement
    await until(() => pear()?.getAttribute('role') === 'option')
    await until(() => !portal.hasAttribute('hidden'))
    await tick()
    expect(isHiddenFromAT(pear())).toBe(false)
    await userEvent.click(pear())
    await tick()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(isOpen()).toBe(true)
  })
})
