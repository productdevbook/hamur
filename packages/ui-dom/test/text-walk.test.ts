// @vitest-environment jsdom
import { TEXT_BREAK, findTextMatches } from '@hamur/ui-core'
import { afterEach, describe, expect, it } from 'vitest'
import { getFolds, revealNode } from '../src/reveal'
import { createTextRange, getTextOffset, walkText } from '../src/text-walk'

const region = (html: string) => {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.append(root)
  return root
}
const read = (html: string) => walkText(region(html)).text.split(TEXT_BREAK)
const find = (root: Element, query: string) => {
  const walked = walkText(root)
  return findTextMatches(walked.text, query).map(([start, end]) =>
    createTextRange(walked, start, end)!,
  )
}

describe.skipIf(typeof document === 'undefined')('text walk', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('joins inline elements and breaks between blocks', () => {
    expect(read('<b>f</b>oo<p>bar</p><p>baz</p>')).toEqual(['foo', 'bar', 'baz', ''])
    expect(read('foo<br>bar')).toEqual(['foo', 'bar'])
    expect(read('foo<span style="display:contents">bar</span>')).toEqual(['foobar'])
  })

  it.each([
    { name: 'a script', html: '<script>x</script>' },
    { name: 'a style', html: '<style>x</style>' },
    { name: 'a template', html: '<template>x</template>' },
    { name: 'a textarea', html: '<textarea>x</textarea>' },
    { name: 'an inert element', html: '<b inert>x</b>' },
    { name: 'a hidden element', html: '<b hidden>x</b>' },
    { name: 'display none', html: '<b style="display:none">x</b>' },
    { name: 'visibility hidden', html: '<b style="visibility:hidden">x</b>' },
    { name: 'a comment', html: '<!--x-->' },
  ])('leaves out $name', ({ html }) => {
    expect(
      walkText(region(`a${html}b`))
        .text.split(TEXT_BREAK)
        .join(''),
    ).toBe('ab')
  })

  it('leaves out what has the attribute, when it is given one', () => {
    const root = region('a<b data-skip>x</b>b')
    expect(walkText(root).text).toBe('axb')
    expect(walkText(root, { ignoreAttribute: 'data-skip' }).text).toBe('ab')
  })

  it('keeps what a find can open, and aria-hidden text', () => {
    expect(read('<div hidden="until-found">a</div>')).toContain('a')
    expect(read('<details><summary>s</summary><p>a</p></details>')).toEqual(['s', 'a', ''])
    expect(read('<b aria-hidden="true">a</b>')).toEqual(['a'])
    expect(read('<b style="visibility:hidden">x<i style="visibility:visible">a</i></b>')).toEqual([
      'a',
    ])
  })

  it('makes a range across elements', () => {
    const root = region('a <b>f</b>oo b')
    const [range] = find(root, 'foo')
    expect(range.toString()).toBe('foo')
    expect(range.startContainer).toBe(root.querySelector('b')!.firstChild)
    expect([range.startOffset, range.endOffset]).toEqual([0, 2])
  })

  it('has no range once a node got shorter', () => {
    const root = region('one two')
    const walked = walkText(root)
    ;(root.firstChild as Text).data = 'one'
    expect(createTextRange(walked, 4, 7)).toBeNull()
  })

  it('gives the offset of a position', () => {
    const root = region('<p>one</p><p>two</p>')
    const walked = walkText(root)
    const [first, second] = root.children
    expect(getTextOffset(walked, second.firstChild!, 1)).toBe(5)
    expect(getTextOffset(walked, root, 0)).toBe(0)
    expect(getTextOffset(walked, root, 1)).toBe(4)
    expect(getTextOffset(walked, first, 1)).toBe(4)
    expect(getTextOffset(walked, root, 2)).toBe(walked.text.length)
  })
})

describe.skipIf(typeof document === 'undefined')('reveal', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('opens the folds around a node, the nearest first', () => {
    const root = region(
      '<details><summary>s</summary><div id="a" hidden="until-found"><div id="b" hidden="until-found">x</div></div></details>',
    )
    const order: string[] = []
    root.addEventListener('beforematch', (event) => {
      const element = event.target as Element
      order.push(`${element.id}:${element.getAttribute('hidden')}`)
    })
    const inner = root.querySelector('#b')!
    const details = root.querySelector('details')!
    expect(getFolds(inner.firstChild!, root).map((each) => each.id || each.localName)).toEqual([
      'b',
      'a',
      'details',
    ])
    revealNode(inner.firstChild!, root)
    expect(order).toEqual(['b:until-found', 'a:until-found'])
    expect(root.querySelectorAll('[hidden]')).toHaveLength(0)
    expect(details.open).toBe(true)
    expect(getFolds(inner.firstChild!, root)).toEqual([])
  })

  it('does not open a details for its summary, nor what is around the root', () => {
    const outer = region('<div hidden="until-found"><details><summary>s</summary>x</details></div>')
    const details = outer.querySelector('details')!
    expect(getFolds(details.firstChild!.firstChild!, details)).toEqual([])
    expect(getFolds(details.lastChild!, details)).toEqual([details])
  })
})
