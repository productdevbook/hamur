type Loose = Omit<HTMLElement, 'addEventListener' | 'querySelector' | 'querySelectorAll'>

/** A custom element of an html example: its parts are tags, so any property it sets is its own. */
export interface WebElement extends Loose {
  // oxlint-disable-next-line typescript/no-explicit-any -- the properties of any custom element
  [property: string]: any
  // oxlint-disable-next-line typescript/no-explicit-any -- the event of any custom event
  addEventListener(
    type: string,
    listener: ((event: any) => void) | EventListenerObject | null,
    options?: AddEventListenerOptions | boolean,
  ): void
  querySelector(selector: string): WebElement
  querySelectorAll(selector: string): NodeListOf<WebElement>
}

export interface WebDocument {
  body: HTMLElement
  querySelector(selector: string): WebElement
  querySelectorAll(selector: string): WebElement[]
  getElementById(id: string): WebElement
  createElement(tag: string): WebElement
}

/**
 * `document` for an example's script: a lookup finds the example's own markup first and the page
 * second, since a popup a part opens may sit outside the example's element.
 */
export function webDocument(host: ParentNode): WebDocument {
  return {
    body: document.body,
    querySelector: (selector) =>
      asWeb(host.querySelector(selector) ?? document.querySelector(selector)),
    querySelectorAll: (selector) => {
      const inside = host.querySelectorAll(selector)
      return [...(inside.length ? inside : document.querySelectorAll(selector))].map(asWeb)
    },
    getElementById: (id) =>
      asWeb(host.querySelector(`#${CSS.escape(id)}`) ?? document.getElementById(id)),
    createElement: (tag) => asWeb(document.createElement(tag)),
  }
}

const asWeb = (element: Element | null) => element as unknown as WebElement
