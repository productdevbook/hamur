import { useHead } from "@hamur/adapter-react"

export default function Support() {
  useHead({
    script: [{ src: "/chat.js", defer: "" }],
    link: [{ rel: "stylesheet", href: "/chat.css" }],
  })
  return <h1>Support</h1>
}
