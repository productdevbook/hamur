/**
 * The chai matchers of `@mui/internal-test-utils` that the upstream tests use, as vitest matchers
 * (the neutral layer replaces that package, so its chai plugin is not registered).
 *
 * - `toBeInaccessible`, used by the Dialog and Menu tests.
 * - `toHaveComputedStyle`, used by the Progress and Meter indicator tests in the browser (the chai
 *   matcher compares longhand properties, in hyphen case, with `getComputedStyle`).
 * - `toBeEmptyDOMElement`: jest-dom counts empty text nodes, which React never creates but Vue and
 *   Svelte leave as anchors of dynamic content. Only comments and empty text are ignored here.
 * - `toBeVisible`: upstream's chai plugin defines it as chai-dom's `visible`, which only reads the
 *   computed `visibility`, and it wins over jest-dom's. jest-dom's also fails on `opacity: 0`, which
 *   a positioner without an anchor keeps (it is never positioned), so upstream's tests that render
 *   an open popup without a trigger would fail here on the matcher alone. Upstream's version also
 *   drops `.not` (it asserts through a fresh chai assertion), so `.not.toBeVisible()` passes there
 *   for anything not `visibility: hidden`. Here `.not` uses jest-dom's full check instead, which is
 *   stricter: `hidden`, `display: none` and `opacity: 0` all count as not visible.
 * - `toWarnDev` and `toErrorDev`, the console matchers of the same package (`console.warn` and
 *   `console.error`), see `consoleMatcher`.
 */
import { expect } from 'vitest'
import { isInaccessible } from '@testing-library/dom'
import { toBeVisible as jestDomToBeVisible } from '@testing-library/jest-dom/matchers'

const kebabCase = (name: string) => {
  const hyphenated = name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
  return /^(moz|ms|o|webkit)-/.test(hyphenated) ? `-${hyphenated}` : hyphenated
}

/** `util.format` for the placeholders console calls use (a browser has no `node:util`). */
function formatMessage(format: unknown, ...args: unknown[]) {
  if (typeof format !== 'string') {
    return [format, ...args].map(String).join(' ')
  }
  let index = 0
  const formatted = format.replace(/%[sdifjoO%]/g, (placeholder) => {
    if (placeholder === '%%') {
      return '%'
    }
    if (index >= args.length) {
      return placeholder
    }
    const value = args[index++]
    return placeholder === '%j' || placeholder === '%o' || placeholder === '%O'
      ? JSON.stringify(value)
      : String(value)
  })
  return [formatted, ...args.slice(index).map(String)].join(' ')
}

/**
 * Ports `addConsoleMatcher` of `@mui/internal-test-utils`' chai plugin. The callback runs with the
 * console method replaced; each call must include the next expected message (a string, or a
 * RegExp that matches), no other call may be made, and every message must have been logged. It
 * returns a promise when the callback does, and the console is restored once that settles.
 * `.not.toWarnDev()` asserts the callback logs nothing.
 */
function consoleMatcher(method: 'warn' | 'error', matcherName: string) {
  return function matcher(
    this: { isNot: boolean },
    received: () => unknown,
    expectedInput: string | RegExp | false | Array<string | RegExp | false> = [],
  ) {
    const { isNot } = this
    const expected = (Array.isArray(expectedInput) ? expectedInput : [expectedInput]).filter(
      (message): message is string | RegExp => message !== false,
    )
    if (!isNot && expected.length === 0) {
      return {
        pass: false,
        message: () =>
          `Expected to call console.${method} but didn't provide messages. ` +
          `If you don't expect any messages prefer \`expect().not.${matcherName}()\`.`,
      }
    }
    const remaining = expected.slice()
    const unexpected: string[] = []
    let matched = 0
    const original = console[method]
    console[method] = (format: unknown, ...args: unknown[]) => {
      const actual = formatMessage(format, ...args)
      const next = remaining.shift()
      matched += 1
      if (next === undefined) {
        unexpected.push(`Expected no more ${method} messages but got:\n"${actual}"`)
      } else if (typeof next === 'string' ? !actual.includes(next) : !next.test(actual)) {
        unexpected.push(`Expected #${matched} "${next}" to be included in \n"${actual}"`)
      }
    }
    const report = () => {
      const failures = [
        ...unexpected,
        ...(isNot
          ? []
          : remaining.map((message) => `Could not match console.${method} call "${message}"`)),
      ]
      // Under `.not`, vitest fails a matcher that passes: pass when something went wrong.
      const ok = failures.length === 0
      return {
        pass: isNot ? !ok : ok,
        message: () =>
          ok
            ? `expected console.${method} not to be called as described`
            : `Recorded unexpected console.${method} calls:\n\n  - ${failures.join('\n\n  - ')}`,
      }
    }
    let result: unknown
    try {
      result = received()
    } catch (error) {
      console[method] = original
      throw error
    }
    if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
      return Promise.resolve(result)
        .then(report, (error) => {
          throw error
        })
        .finally(() => {
          console[method] = original
        })
    }
    console[method] = original
    return report()
  }
}

const neutralMatchers: Parameters<typeof expect.extend>[0] = {
  toWarnDev: consoleMatcher('warn', 'toWarnDev'),
  toErrorDev: consoleMatcher('error', 'toErrorDev'),
  toBeEmptyDOMElement(received: HTMLElement) {
    const nodes = [...received.childNodes].filter(
      (node) => node.nodeType !== 8 && !(node.nodeType === 3 && node.textContent === ''),
    )
    const pass = nodes.length === 0
    return {
      pass,
      message: () =>
        `expected element ${pass ? 'not ' : ''}to be empty, received ${received.innerHTML}`,
    }
  },
  toHaveComputedStyle(received: Element, expected: Record<string, string>) {
    if (received?.nodeType !== 1) {
      throw new Error(`Expected an Element but got ${String(received)}`)
    }
    const computed = received.ownerDocument.defaultView!.getComputedStyle(received)
    const expectedStyle: Record<string, string> = {}
    const actualStyle: Record<string, string> = {}
    for (const [name, value] of Object.entries(expected)) {
      const property = kebabCase(name)
      expectedStyle[property] = value
      actualStyle[property] = computed.getPropertyValue(property)
    }
    const pass = this.equals(actualStyle, expectedStyle)
    return {
      pass,
      actual: actualStyle,
      expected: expectedStyle,
      message: () =>
        `expected ${received.outerHTML.slice(0, 200)} ${pass ? 'not ' : ''}to have computed style ${JSON.stringify(expectedStyle)}, got ${JSON.stringify(actualStyle)}`,
    }
  },
  toBeInaccessible(received: Element) {
    const pass = isInaccessible(received)
    return {
      pass,
      message: () => `expected element ${pass ? 'not ' : ''}to be inaccessible`,
    }
  },
  toBeVisible(received: HTMLElement) {
    if (this.isNot) {
      return jestDomToBeVisible.call(this as any, received)
    }
    const attached = received.getRootNode({ composed: true }) === received.ownerDocument
    const visibility = attached
      ? received.ownerDocument.defaultView!.getComputedStyle(received).visibility
      : received.style.visibility
    const pass = visibility !== 'hidden' && visibility !== 'collapse'
    return {
      pass,
      message: () =>
        pass
          ? `expected ${received.outerHTML.slice(0, 200)} not to be visible`
          : `expected ${received.outerHTML.slice(0, 200)} to be visible, but it was ${visibility}`,
    }
  },
}

/**
 * Registers the matchers. Not exported from `./index`: importing it there registers them before an
 * adapter's helpers load jest-dom, whose `toBeVisible` then wins. An adapter whose helpers register
 * `@testing-library/jest-dom` after this
 * module loaded calls it again, so these win (jest-dom's `toBeVisible` fails on the `opacity: 0` of
 * a positioner that has no anchor).
 */
export function installNeutralMatchers() {
  expect.extend(neutralMatchers)
}

installNeutralMatchers()
