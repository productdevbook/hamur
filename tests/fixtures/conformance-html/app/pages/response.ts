import { useResponseHeader } from "@hamur/adapter-html"

export default function Response(): string {
  useResponseHeader("x-a").value = "1"
  useResponseHeader("set-cookie").value = "c321=1; Path=/"
  return "<main><h1>Response</h1></main>"
}
