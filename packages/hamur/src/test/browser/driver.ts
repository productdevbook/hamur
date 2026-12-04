import type { Backend } from "./find.ts"

export type Modifier = "Shift" | "Control" | "Alt" | "Meta"
export type ImageFormat = "png" | "jpeg" | "webp"

/** What a test page needs of one backend; `send` and `on` are the DevTools protocol, which `"webkit"` does not have. */
export interface Driver {
  readonly backend: Backend
  /** Resolves at the load event of the new document. */
  navigate(url: string): Promise<void>
  /** Rejects with a `PageError` carrying the page's own description when the expression throws. */
  evaluate(expression: string): Promise<unknown>
  /** Clicks the centre of the element, which the page found already. */
  click(selector: string, timeout: number): Promise<void>
  insertText(text: string): Promise<void>
  press(key: string, modifiers: Modifier[]): Promise<void>
  /** Starts a reload; the page waits for the new document itself. */
  reload(): Promise<void>
  screenshot(format: ImageFormat, quality: number | undefined): Promise<Blob>
  send?(method: string, params?: Record<string, unknown>): Promise<any>
  on?(event: string, listener: (params: any) => void): void
  close(): Promise<void>
}

export class PageError extends Error {}
