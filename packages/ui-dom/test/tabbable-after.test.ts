// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { getTabbableAfter } from '../src/popups/tabbable'

afterEach(() => {
  document.body.innerHTML = ''
})

const after = (html: string) => {
  document.body.innerHTML = html
  return getTabbableAfter(document.getElementById('box')!)?.id ?? null
}
const box = '<div id="box" tabindex="0"><button id="inside"></button></div>'

it.each([
  {
    name: 'the next one',
    html: `<a id="a" href="#"></a>${box}<p><a id="b" href="#"></a></p>`,
    id: 'b',
  },
  {
    name: 'past what Tab skips',
    html: `${box}<button disabled></button><div tabindex="-1"></div><div hidden><a href="#"></a></div><a id="b" href="#"></a>`,
    id: 'b',
  },
  { name: 'the first of the page after the last', html: `<a id="a" href="#"></a>${box}`, id: 'a' },
  { name: 'none', html: box, id: null },
])('finds $name', ({ html, id }) => {
  expect(after(html)).toBe(id)
})
