import { setResponseStatus } from "@hamur/adapter-preact"

export default function Gone() {
  setResponseStatus(404)
  return (
    <main>
      <h1>Gone</h1>
    </main>
  )
}
