import { type FunctionComponent, type JSXOutput, jsx } from "@qwik.dev/core"
import { serverComponentAttributes, serverComponentProps } from "hamur/adapter"
import { hasChildren } from "./children.ts"
import { ClientPart } from "./client-part.tsx"
import { serverComponentUid } from "./server-uid.ts"

/** The server side of a server-only component: `component` inline inside `<hamur-component>`, which the client keeps as the server wrote it. */
export function serverComponent(name: string, component: unknown): (props: Record<string, unknown>) => JSXOutput {
  function ServerComponent(props: Record<string, unknown>): JSXOutput {
    const text = serverComponentProps(name, props, hasChildren(props.children))
    return jsx("hamur-component", {
      name,
      uid: serverComponentUid(name, text),
      ...serverComponentAttributes(name),
      children: jsx(component as FunctionComponent<Record<string, unknown>>, props),
    })
  }
  return ServerComponent
}

/**
 * The server side of a client-only component renders no markup of it: the page carries its `name` and props, and the browser
 * loads the component's chunk once the document is ready. Its children are not carried.
 */
export function clientComponent(name: string): (props: Record<string, unknown>) => JSXOutput {
  return function ClientComponent(props) {
    const args = { ...props }
    delete args.children
    return jsx(ClientPart, { name, args })
  }
}
