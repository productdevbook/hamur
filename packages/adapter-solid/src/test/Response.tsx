import { HttpHeader, HttpStatusCode, setResponseStatus, useResponseHeader } from "../index.ts"

export default function Response() {
  setResponseStatus(404, "Gone")
  const [value, setHeader] = useResponseHeader("x-a")
  setHeader("1")
  return (
    <p>
      own markup {String(value())}
      <HttpHeader name="x-b" value="2" />
      <HttpStatusCode code={410} text="Gone Away" />
    </p>
  )
}
