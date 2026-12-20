import type { Component } from "svelte"
import ServerComponent from "../ServerComponentClient.svelte"
import { withServer } from "../server-component.ts"

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): Component<Record<string, unknown>> {
  return withServer(ServerComponent, { name })
}
