import { type FunctionComponent, type JSXOutput, jsx, useId } from "@qwik.dev/core"
import { serverComponentAttributes, serverComponentProps } from "hamur/adapter"
import { hasChildren } from "./children.ts"

/** The server side of a server-only component: `component` inline inside `<hamur-component>`, which the client keeps as the server wrote it. */
export function serverComponent(name: string, component: unknown): (props: Record<string, unknown>) => JSXOutput {
  function ServerComponent(props: Record<string, unknown>): JSXOutput {
    const uid = useId()
    serverComponentProps(name, props, hasChildren(props.children))
    return jsx("hamur-component", {
      name,
      uid,
      ...serverComponentAttributes(name),
      children: jsx(component as FunctionComponent<Record<string, unknown>>, props),
    })
  }
  return ServerComponent
}

/** The server side of a client-only component renders nothing. */
export function clientComponent(): () => JSXOutput {
  return () => null
}
