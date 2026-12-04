import { env } from "hamur"

export default {
  framework: "html",
  preset: "bun",
  scheduledTasks: { "* * * * *": "tick" },
  tasks: { runOnStart: ["boot"], http: { token: env("TASKS_TOKEN") } },
}
