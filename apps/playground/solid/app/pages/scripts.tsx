import { useScript } from "@hamur/scripts/solid"

export default function Scripts() {
  const script = useScript("/hello.js")
  return (
    <main>
      <h1>Scripts</h1>
      <p>{`Script status: ${script.status()}`}</p>
    </main>
  )
}
