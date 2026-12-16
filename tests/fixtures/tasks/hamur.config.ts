import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  scheduledTasks: { "* * * * *": "tick" },
  tasks: { runOnStart: ["boot"], http: { token: env("TASKS_TOKEN") } },
}))
