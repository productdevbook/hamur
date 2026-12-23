/**
 * Reads a part of a page in the browser and writes its shape (`apps/ui/app/lib/shape.ts`): what the
 * reader can press as a key, what they read as a line, each where it stands. `page.evaluate` runs it,
 * so it uses nothing from outside itself.
 */
// oxlint-disable-next-line no-explicit-any -- the scripts' tsconfig has no DOM lib
type Dom = any

export function shapeOf(root: Dom): string {
  const { document, getComputedStyle } = globalThis as Dom
  interface Box {
    left: number
    top: number
    right: number
    bottom: number
  }
  interface Part extends Box {
    kind: string
    cells?: number[]
  }
  const PRESSED =
    'button, a, summary, [role=button], [role=switch], [role=checkbox], [role=radio], [role=tab], [role=option], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=slider], [role=separator][tabindex]'
  const CELLS =
    'button, input, td, rect, [role=gridcell], [role=option], [role=radio], [role=img], [data-date], [data-cell]'

  const outer: Box = root.getBoundingClientRect()
  const parts: Part[] = []
  const seen = new Set<Dom>()
  const pen = document.createElement('canvas').getContext('2d')

  const alpha = (color: string) => {
    if (color === 'transparent') return 0
    const slash = color.match(/\/\s*([\d.]+)/)
    if (slash) return Number(slash[1])
    const numbers = color.match(/[\d.]+/g) ?? []
    return color.startsWith('rgba') ? Number(numbers[3]) : numbers.length ? 1 : 0
  }
  const cut = (box: Box, by: Box): Box => ({
    left: Math.max(box.left, by.left),
    top: Math.max(box.top, by.top),
    right: Math.min(box.right, by.right),
    bottom: Math.min(box.bottom, by.bottom),
  })
  const boxOf = (left: number, top: number, width: number, height: number): Box => ({
    left,
    top,
    right: left + width,
    bottom: top + height,
  })
  const add = (kind: string, box: Box, clip: Box, cells?: number[]) => {
    const { left, top, right, bottom } = cut(box, clip)
    if (right - left < 1 || bottom - top < 1) return
    // A key or a line of which less than half shows would read as something else.
    if ('crl'.includes(kind) && bottom - top < (box.bottom - box.top) * 0.45) return
    parts.push({ kind, left, top, right, bottom, cells })
  }
  const clips = (style: Dom) => style.overflowX !== 'visible' || style.overflowY !== 'visible'
  const hidden = (style: Dom) =>
    style.display === 'none' ||
    style.visibility !== 'visible' ||
    Number(style.opacity) <= 0.05 ||
    style.clipPath === 'inset(50%)' ||
    /rect\(0/.test(style.clip)
  const take = (element: Dom) => {
    seen.add(element)
    for (const child of element.querySelectorAll('*')) seen.add(child)
  }

  /** Rows and columns of like things (days, colors, digits) are one block of keys. */
  function blocks() {
    const alike = new Map<string, [Dom, Dom][]>()
    for (const element of root.querySelectorAll(CELLS)) {
      const rect = element.getBoundingClientRect()
      if (rect.width < 6 || rect.height < 6 || hidden(getComputedStyle(element))) continue
      if ((element.textContent ?? '').trim().length > 5) continue
      if (element.querySelector('button, input, [role=gridcell]')) continue
      const size = `${Math.round(rect.width / 2.5)}x${Math.round(rect.height / 2.5)}`
      alike.set(size, [...(alike.get(size) ?? []), [element, rect]])
    }
    const steps = (values: number[]) =>
      [...new Set(values.map(Math.round))]
        .sort((a, b) => a - b)
        .filter((value, i, all) => !i || value - all[i - 1] > 3)
    const taken: Box[] = []
    for (const group of [...alike.values()].sort((a, b) => b.length - a.length)) {
      let clip: Box = outer
      for (let up = group[0][0].parentElement; up && up !== document.body; up = up.parentElement)
        if (clips(getComputedStyle(up))) clip = cut(clip, up.getBoundingClientRect())
      const shown = group.filter(
        ([element, { top, bottom, left, right }]) =>
          !seen.has(element) &&
          top >= clip.top - 3 &&
          bottom <= clip.bottom + 4 &&
          left >= clip.left - 3 &&
          right <= clip.right + 20,
      )
      if (shown.length < 6) continue
      const xs = steps(shown.map(([, rect]) => rect.left))
      const ys = steps(shown.map(([, rect]) => rect.top))
      const { width, height } = shown[0][1]
      const count = xs.length * ys.length
      if (count > shown.length * 1.45 || xs.length < 3 || width * height > 9000) continue
      const pitch = (xs.at(-1)! - xs[0]) / (xs.length - 1)
      if (xs.some((x, i) => i && Math.abs(x - xs[i - 1] - pitch) > 3)) continue
      const box = {
        left: xs[0],
        top: ys[0],
        right: xs.at(-1)! + width,
        bottom: ys.at(-1)! + height,
      }
      const over = (other: Box) =>
        box.left < other.right - 2 &&
        box.right > other.left + 2 &&
        box.top < other.bottom - 2 &&
        box.bottom > other.top + 2
      if (taken.some(over)) continue
      taken.push(box)
      for (const [element] of group) take(element)
      add('g', box, outer, [xs.length, count, Math.max(3, Math.round(pitch - width))])
    }
  }

  function lines(node: Dom, style: Dom, clip: Box) {
    if (alpha(style.color) < 0.05) return
    const range = document.createRange()
    range.selectNodeContents(node)
    const rows: Box[] = []
    for (const { left, top, right, bottom, width } of range.getClientRects()) {
      if (width < 2) continue
      const last = rows.at(-1)
      if (last && Math.abs(top - last.top) < 4) last.right = Math.max(last.right, right)
      else rows.push({ left, top, right, bottom })
    }
    const thick = Math.min(Number.parseFloat(style.fontSize) * 0.62, 22)
    for (const { left, top, right, bottom } of rows)
      add('l', boxOf(left, (top + bottom - thick) / 2, right - left, thick), clip)
  }

  function field(element: Dom, style: Dom, rect: Dom, surface: boolean, clip: Box) {
    if (surface && rect.height > 16) add('w', rect, clip)
    const tag = element.tagName.toUpperCase()
    const own = tag === 'INPUT' || tag === 'TEXTAREA'
    const text = String(
      tag === 'SELECT'
        ? (element.selectedOptions[0]?.text ?? '')
        : own
          ? element.value || element.placeholder
          : element.textContent,
    )
    if (!text) return
    pen.font = style.font
    const size = Number.parseFloat(style.fontSize)
    const width = Math.min(pen.measureText(text.split('\n')[0]).width, rect.width - 20)
    const top =
      tag === 'TEXTAREA'
        ? rect.top + Number.parseFloat(style.paddingTop) + size * 0.35
        : rect.top + (rect.height - size * 0.6) / 2
    if (width > 4)
      add(
        'l',
        boxOf(rect.left + Number.parseFloat(style.paddingLeft) + 1, top, width, size * 0.6),
        clip,
      )
  }

  function walk(element: Dom, clip: Box) {
    if (seen.has(element)) return
    const tag = element.tagName.toUpperCase()
    if (['STYLE', 'SCRIPT', 'TRACK', 'SOURCE', 'TEMPLATE'].includes(tag)) return
    const style = getComputedStyle(element)
    if (hidden(style)) return
    const rect = element.getBoundingClientRect()
    const { left, top, width, height } = rect
    if (width <= 1 && height <= 1 && clips(style)) return
    const long = Math.max(width, height)

    if (tag === 'CANVAS')
      return add(
        height <= 48 ? 'l' : 'p',
        height <= 48 ? boxOf(left, top + height / 2 - 3, width, 6) : rect,
        clip,
      )
    if (tag === 'IMG' || tag === 'VIDEO') {
      const disc =
        Number.parseFloat(style.borderRadius) >= width / 2 - 1 || style.borderRadius === '50%'
      return add(long < 40 && tag === 'IMG' ? 'i' : disc ? 'r' : 'm', rect, clip)
    }
    if (tag === 'SVG') {
      if (width > 90 && element.closest('[class*=qr]')) return code(rect, clip)
      if (long >= 48) {
        const drawn = element.closest('[class*=signature], [class*=pad]')
        add(drawn ? 'p' : height < 48 && width > 90 ? 'l' : 'm', rect, clip)
      } else if (width >= 8) add('i', rect, clip)
      return
    }
    if (tag === 'INPUT' && /checkbox|radio/.test(element.type))
      return width >= 11 ? add(element.type === 'radio' ? 'r' : 'c', rect, clip) : undefined
    if (tag === 'INPUT' && /range|file|hidden/.test(element.type)) return

    const sides = ['Top', 'Right', 'Bottom', 'Left'].map(
      (side) =>
        Number.parseFloat(style[`border${side}Width`]) >= 1 &&
        style[`border${side}Style`] !== 'none' &&
        alpha(style[`border${side}Color`]) > 0.05,
    )
    const edges = sides.filter(Boolean).length
    const image = style.backgroundImage !== 'none'
    const filled = alpha(style.backgroundColor) > 0.04
    const under = element.parentElement
      ? getComputedStyle(element.parentElement).backgroundColor
      : ''
    const surface = (filled && style.backgroundColor !== under) || edges >= 3 || image
    const corner = style.borderTopLeftRadius
    const radius = (Number.parseFloat(corner) || 0) * (corner.includes('%') ? width / 100 : 1)
    const disc = radius >= Math.min(width, height) / 2 - 1 && Math.abs(width - height) <= 2
    const text = element.textContent.trim()
    const role = element.getAttribute('role')
    const pressed = element.matches(PRESSED)
    const typed =
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      (element.isContentEditable && element.getAttribute('contenteditable') !== null)
    if (typed || role === 'combobox') return field(element, style, rect, surface, clip)
    if (!element.children.length && !text && !surface && width >= 10 && long <= 44) {
      const drawn = ['::before', '::after'].some(
        (side) => !['', 'none', 'normal'].includes(getComputedStyle(element, side).content),
      )
      if (drawn) return add('i', boxOf(left + 2, top + 2, width - 4, height - 4), clip)
    }

    if (surface && width >= 3 && height >= 3) {
      const toggle =
        role === 'switch' ||
        (pressed &&
          !text &&
          element.children.length === 1 &&
          radius >= height / 2 - 1 &&
          width > height * 1.3 &&
          width < height * 2.4)
      if ((height <= 14 && width >= 30) || (width <= 14 && height >= 30))
        add(Math.min(width, height) <= 2 ? 'u' : 'a', rect, clip)
      else if (toggle) add('a', rect, clip)
      else if (pressed && height <= 76 && !(width > 240 && height > 56))
        return add(disc ? 'r' : 'c', rect, clip)
      else if (long <= 30 && !pressed) return add(disc ? 'r' : text ? 'a' : 'c', rect, clip)
      else if (disc && width <= 160) return add('r', rect, clip)
      else if (height <= 32 && width <= 170 && text && !element.querySelector('input'))
        return add(pressed || element.querySelector('button') ? 'c' : 'a', rect, clip)
      else if (height <= 60 && element.querySelector('input:not([type=hidden]), textarea'))
        add('w', rect, clip)
      else if (image && (style.backgroundImage.includes('url(') || (width > 60 && height > 40)))
        add('m', rect, clip)
      else add('p', rect, clip)
    } else if (disc && width >= 60 && element.children.length) add('o', rect, clip)
    else if (width >= 40 && (sides[0] || sides[2])) {
      if (sides[2]) add('u', boxOf(left, rect.bottom - 1, width, 1), clip)
      if (sides[0]) add('u', boxOf(left, top, width, 1), clip)
    } else if (edges === 1 && height >= 30)
      add('u', boxOf(sides[3] ? left : rect.right - 1, top, 1, height), clip)

    const inner = clips(style) ? cut(clip, rect) : clip
    for (const node of element.childNodes) {
      if (node.nodeType === 3 && node.textContent.trim()) lines(node, style, inner)
      else if (node.nodeType === 1) walk(node, inner)
    }
  }

  /** A QR code: its three corners and a few of its squares. */
  function code({ left, top, width, height }: Dom, clip: Box) {
    const corner = width * 0.24
    const edge = width * 0.07
    add('p', boxOf(left, top, width, height), clip)
    for (const [x, y] of [
      [edge, edge],
      [width - edge - corner, edge],
      [edge, height - edge - corner],
    ])
      add('c', boxOf(left + x, top + y, corner, corner), clip)
    const start = edge + corner + 8
    const rest = width - edge * 2 - corner - 8
    add('g', boxOf(left + start, top + start, rest, rest), clip, [5, 25, 4])
  }

  blocks()
  walk(
    root,
    boxOf(
      outer.left - 1,
      outer.top - 1,
      outer.right - outer.left + 2,
      outer.bottom - outer.top + 2,
    ),
  )

  const near = (a: number, b: number) => Math.abs(a - b) < 5
  const kept: Part[] = []
  for (const part of parts) {
    const last = kept.at(-1)
    if (part.kind === 'l' && last?.kind === 'l' && Math.abs(last.top - part.top) <= 3) {
      if (part.left >= last.left && part.left - last.right < 5) {
        last.right = Math.max(last.right, part.right)
        continue
      }
    }
    const twice = kept.some(
      (other) =>
        other.kind === part.kind &&
        !'lu'.includes(part.kind) &&
        near(other.left, part.left) &&
        near(other.top, part.top) &&
        near(other.right, part.right) &&
        near(other.bottom, part.bottom),
    )
    if (!twice) kept.push(part)
  }
  const size = [outer.right - outer.left, outer.bottom - outer.top]
  return [
    size.map(Math.round).join(','),
    ...kept.map(({ kind, left, top, right, bottom, cells = [] }) => {
      const box = [left - outer.left, top - outer.top, right - left, Math.max(1, bottom - top)]
      return kind + [...box.map(Math.round), ...cells].join(',')
    }),
  ].join(';')
}
