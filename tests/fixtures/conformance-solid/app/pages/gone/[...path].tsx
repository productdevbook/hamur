import { setResponseStatus } from "@hamur/adapter-solid"

export default function Gone() {
  setResponseStatus(404)
  return (
    <main>
      <h1>Gone</h1>
    </main>
  )
}
