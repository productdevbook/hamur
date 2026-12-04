import { useResponseHeader } from "@hamur/adapter-preact"

export default function Response() {
  const [, setA] = useResponseHeader("x-a")
  const [, setCookie] = useResponseHeader("set-cookie")
  setA("1")
  setCookie("c321=1; Path=/")
  return (
    <main>
      <h1>Response</h1>
    </main>
  )
}
