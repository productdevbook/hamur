import { createFileRoute } from "@tanstack/react-router"
import { GET } from "../../posts.js"

export const Route = createFileRoute("/api/posts")({
  server: { handlers: { GET: () => GET() } },
})
