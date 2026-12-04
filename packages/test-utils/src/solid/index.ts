import { fileURLToPath } from "node:url"
import type { Component } from "solid-js"
import type { ComponentProps } from "@solidjs/web"
import type { RenderedComponent, RouteStub } from "hamur/test"
import type { PropsOf as LibraryProps } from "hamur/test/internal"
import {
  mockComponent as mockComponentOf,
  mount,
  render,
  type MountedOf,
  type MountOptionsOf,
  type RenderSuspendedOptionsOf,
} from "../mount.ts"

export type PropsOf<C> = LibraryProps<C, C extends Component<any> ? ComponentProps<C> : Record<string, unknown>>
export type MountOptions<C> = MountOptionsOf<PropsOf<C>>
export type Mounted<C> = MountedOf<PropsOf<C>>

const ENTRY = fileURLToPath(new URL("./mount-entry.ts", import.meta.url))

export function mountSuspended<C = unknown>(
  component: string | RouteStub,
  options?: MountOptions<C>,
): Promise<Mounted<C>> {
  return mount("solid", ENTRY, component, options)
}

export function renderSuspended<C>(
  component: C | string | RouteStub,
  options?: RenderSuspendedOptionsOf<PropsOf<C>>,
): Promise<RenderedComponent> {
  return render(component, options)
}

export function mockComponent(path: string, replacement: string | (() => unknown)): Promise<void> {
  return mockComponentOf(path, replacement)
}
