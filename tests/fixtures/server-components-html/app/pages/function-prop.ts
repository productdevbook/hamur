import Highlight from "../components/Highlight.server.ts"

export default function FunctionProp(): string {
  return Highlight({ code: "x", onClick: () => {} } as never)
}
