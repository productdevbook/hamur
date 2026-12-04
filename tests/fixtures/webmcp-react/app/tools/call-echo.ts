import { $fetch, defineTool } from "hamur/app"

export default defineTool({
  description: "Calls the echo endpoint of the site and returns its answer",
  execute: () => $fetch("/api/echo"),
})
