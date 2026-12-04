import { defineSearchCodec } from "hamur/app"

export default defineSearchCodec({
  parse: (search) => JSON.parse(decodeURIComponent(new URLSearchParams(search).get("q") ?? "{}")),
  stringify: (value) => (Object.keys(value).length ? `q=${encodeURIComponent(JSON.stringify(value))}` : ""),
})
