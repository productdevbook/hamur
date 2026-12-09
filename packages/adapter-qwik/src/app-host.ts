import type { Head } from "hamur/app"

/** `<hamur-app>` is a custom element, so the browser lays it out inline; this makes it no box of its own. */
const APP_HOST_STYLE = { style: [{ key: "hamur-app-host", innerHTML: "hamur-app{display:contents}" }] }

/** Pushed for the server render as `injectServerHead` is (the browser keeps the tag), or for a client that creates the host itself. */
export function pushAppHost(head: Head, server: boolean): void {
  head.push(APP_HOST_STYLE, { layer: "base", ...(server ? { server: true } : {}) })
}
