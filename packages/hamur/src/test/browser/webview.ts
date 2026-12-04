import { PageError, type Driver } from "./driver.ts"

const NO_CHROME = "Failed to spawn Chrome"

/** Bun's error when it cannot start the Chrome binary; any other error is a view that could not start. */
export const isChromeMissing = (error: unknown): boolean => error instanceof Error && error.message.includes(NO_CHROME)

// Every view is a tab, and a tab behind another gets no animation frames to settle on.
const ARGV = [
  "--disable-renderer-backgrounding",
  "--disable-background-timer-throttling",
  "--disable-backgrounding-occluded-windows",
  ...(process.platform === "linux" ? ["--no-sandbox", "--disable-dev-shm-usage"] : []),
]

export interface WebViewOptions {
  width: number
  height: number
  /** The Chrome binary of the lookup; `"webkit"` takes none. */
  path?: string
}

const domClick = (selector: string) => `(() => {
  const element = document.querySelector(${JSON.stringify(selector)});
  if (!element) throw new Error("no element");
  element.scrollIntoView({ block: "center", inline: "center" });
  element.click();
  return true;
})()`

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** A test page on `Bun.WebView`; the first `navigate` (to `about:blank`) starts the browser and its DevTools session. */
export async function openWebView(kind: "chrome" | "webkit", options: WebViewOptions): Promise<Driver> {
  const backend: Bun.WebView.Backend =
    kind === "chrome" ? { type: "chrome", path: options.path, url: false, argv: ARGV } : "webkit"
  const view = new Bun.WebView({ width: options.width, height: options.height, backend })
  try {
    await view.navigate("about:blank")
  } catch (error) {
    view.close()
    throw error
  }
  // A view runs one evaluate (and one DevTools command) at a time and throws on a second.
  let tail: Promise<unknown> = Promise.resolve()
  const queued = <T>(work: () => Promise<T>): Promise<T> => {
    const run = tail.then(work)
    tail = run.catch(() => undefined)
    return run
  }
  return {
    backend: kind,
    navigate: (url) => view.navigate(url),
    evaluate: (expression) =>
      queued(() => view.evaluate(expression)).catch((error: unknown) => {
        throw new PageError(message(error))
      }),
    // On webkit the view's native click resolved without the link's handler running (macOS CI), so the element is clicked in the page.
    click: (selector, timeout) =>
      kind === "chrome"
        ? view.click(selector, { timeout })
        : queued(() => view.evaluate(domClick(selector))).then(() => undefined),
    insertText: (text) => view.type(text),
    press: (key, modifiers) => view.press(key, { modifiers }),
    reload: () => view.reload(),
    screenshot: (format, quality) => view.screenshot({ format, ...(quality === undefined ? {} : { quality }) }),
    ...(kind === "chrome"
      ? {
          send: (method: string, params?: Record<string, unknown>) => queued(() => view.cdp(method, params)),
          on: (event: string, listener: (params: any) => void) =>
            view.addEventListener(event, (dispatched: Event) => listener((dispatched as MessageEvent).data)),
        }
      : {}),
    close: async () => view.close(),
  }
}

/** Kills the browser every `Bun.WebView` of this process runs in. */
export function closeWebViews(): void {
  if (typeof Bun !== "undefined" && typeof Bun.WebView === "function") Bun.WebView.closeAll()
}
