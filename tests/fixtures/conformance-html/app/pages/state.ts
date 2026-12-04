import { useState } from "@hamur/adapter-html"

export default function Page(): string {
  const greeting = useState("greeting", () => "server")
  return `<main><h1>State: ${greeting.value}</h1></main>`
}
