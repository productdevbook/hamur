import { useScript } from "@hamur/scripts/preact"

export default function Scripts() {
  const { status } = useScript("/hello.js")
  return (
    <main>
      <h1>Scripts</h1>
      <p>Script status: {status}</p>
    </main>
  )
}
