import { defineSearchCodec } from "hamur/app"

export default defineSearchCodec({
  parse: (search) => {
    const raw = new URLSearchParams(search).get("q")
    return raw ? (JSON.parse(atob(raw)) as Record<string, unknown>) : {}
  },
  stringify: (value) => (Object.keys(value).length ? `q=${btoa(JSON.stringify(value))}` : ""),
})
