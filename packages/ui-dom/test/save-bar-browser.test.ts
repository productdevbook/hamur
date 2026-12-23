import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { loadSaveBar, renderSaveBar } from './save-bar-fixture'

const FIELDS = Array.from(
  { length: 40 },
  (_, index) => `<p style="margin:0"><input name="f${index}" style="height:30px"></p>`,
).join('')

describe.skipIf(typeof document === 'undefined')('SaveBar in a browser', () => {
  let loaded: Awaited<ReturnType<typeof loadSaveBar>>
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    loaded = await loadSaveBar(loadKernel)
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    window.scrollTo(0, 0)
  })

  const render = async (given: Parameters<typeof renderSaveBar>[1]) => {
    const style = document.createElement('style')
    style.textContent =
      'body{margin:0}.save-bar-box{position:fixed;inset:auto 0 0;height:80px;background:#ddd}' +
      '.save-bar-box[data-hidden]{visibility:hidden}'
    document.head.append(style)
    const rendered = renderSaveBar(loaded, given)
    rendered.bar.className = 'save-bar-box'
    rendered.save.textContent = 'Save'
    rendered.discard.textContent = 'Discard'
    cleanups.push(() => style.remove(), rendered.unmount)
    await new Promise((resolve) => setTimeout(resolve))
    return rendered
  }

  it('moves the field it covers out from under it when it appears', async () => {
    const rendered = await render({
      html: `<form id="long">${FIELDS}</form>`,
      options: { forms: ['long'] },
    })
    const field = Array.from(document.querySelectorAll('input')).findLast(
      (input) => input.getBoundingClientRect().bottom <= window.innerHeight,
    )!
    field.focus()
    expect(field.getBoundingClientRect().bottom).toBeGreaterThan(window.innerHeight - 80)
    await browser.userEvent.keyboard('a')
    await vi.waitFor(() =>
      expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        rendered.bar.getBoundingClientRect().top,
      ),
    )
    expect(document.activeElement).toBe(field)
  })

  it.each([
    {
      name: 'a transition brought it up',
      css: '.save-bar-box{transition:translate .15s}.save-bar-box[data-hidden]{translate:0 100%;visibility:visible}',
    },
    { name: 'it grew', css: '.save-bar-box.tall{height:240px}' },
  ])('moves the field it covers when $name', async ({ css }: { css: string }) => {
    const style = document.createElement('style')
    style.textContent = css
    const rendered = await render({
      html: `<form id="long">${FIELDS}</form>`,
      options: { forms: ['long'] },
    })
    document.head.append(style)
    cleanups.push(() => style.remove())
    const isGrowing = css.includes('tall')
    await vi.waitFor(() =>
      expect(rendered.bar.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        window.innerHeight - (isGrowing ? 80 : 0),
      ),
    )
    const limit = window.innerHeight - (isGrowing ? 100 : 0)
    const field = Array.from(document.querySelectorAll('input')).findLast(
      (input) => input.getBoundingClientRect().bottom <= limit,
    )!
    field.focus()
    await browser.userEvent.keyboard('a')
    await vi.waitFor(() => expect(rendered.bar.inert).toBe(false))
    if (isGrowing) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      rendered.bar.classList.add('tall')
    }
    await vi.waitFor(() =>
      expect(rendered.bar.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight),
    )
    await vi.waitFor(() =>
      expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        rendered.bar.getBoundingClientRect().top,
      ),
    )
    expect(document.activeElement).toBe(field)
  })

  it('returns focus from Save to the field in the step that makes the Bar inert', async () => {
    const rendered = await render({
      html: '<form id="short"><input name="a"></form>',
      options: { forms: ['short'], saveAction: () => {} },
    })
    const field = rendered.field('a')
    field.focus()
    await browser.userEvent.keyboard('b')
    await browser.userEvent.keyboard('{Tab}{Tab}')
    expect(document.activeElement).toBe(rendered.save)
    await browser.userEvent.keyboard('{Enter}')
    expect(rendered.bar.inert).toBe(true)
    expect(document.activeElement).toBe(field)
  })

  it('submits every form with changes in one press', async () => {
    const rendered = await render({
      html: '<form id="one"><input name="a"></form><form id="two"><input name="b"></form>',
      options: { forms: ['one', 'two'] },
    })
    const submitted: string[] = []
    document.addEventListener(
      'submit',
      (event) => {
        event.preventDefault()
        submitted.push((event.target as HTMLFormElement).id)
      },
      { signal: AbortSignal.timeout(5000) },
    )
    rendered.type('b', '2')
    rendered.type('a', '1')
    rendered.save.click()
    expect(submitted).toEqual(['one', 'two'])
  })
})
