import { ISLAND_ELEMENT } from "hamur/adapter"
import type { Head } from "hamur/app"

/** `<hamur-app>` is a custom element, so the browser lays it out inline; this makes the page's one no box of its own. An island's host keeps its box: the "visible" trigger observes it. */
export const APP_HOST_RULE = `hamur-app:not(${ISLAND_ELEMENT} > hamur-app){display:contents}`
const APP_HOST_STYLE = { style: [{ key: "hamur-app-host", innerHTML: APP_HOST_RULE }] }

/** Pushed for the server render as `injectServerHead` is (the browser keeps the tag), or for a client that creates the host itself. */
export function pushAppHost(head: Head, server: boolean): void {
  head.push(APP_HOST_STYLE, { layer: "base", ...(server ? { server: true } : {}) })
}
