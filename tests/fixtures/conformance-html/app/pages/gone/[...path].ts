import { setResponseStatus } from "@hamur/adapter-html"

export default function Gone(): string {
  setResponseStatus(404)
  return "<main><h1>Gone</h1></main>"
}
