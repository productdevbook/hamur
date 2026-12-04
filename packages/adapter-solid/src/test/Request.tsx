import {
  useApp,
  useRequestEvent,
  useRequestFetch,
  useRequestHeader,
  useRequestHeaders,
  useRequestURL,
} from "../index.ts"

export default function Request() {
  const app = useApp()
  // @solidjs/babel-plugin escapes each `${}` of a template literal in JSX, and a function comes back wrapped.
  const text = [
    useRequestURL().host,
    useRequestHeader("accept-language"),
    Object.keys(useRequestHeaders(["cookie", "x-none"])).join(","),
    useRequestEvent() === app.event,
    useRequestFetch() === app.fetch,
  ].join("|")
  return <p>{text}</p>
}
