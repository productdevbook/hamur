import { defineConfig, env } from "hamur"

export default defineConfig({
  framework: "react",
  scheduledTasks: {
    "*/15 * * * *": "cache:warm",
    "0 9 * * 1": "report",
    "@daily": ["reports:clean", "report"],
  },
  tasks: {
    http: { token: env("TASKS_TOKEN") },
    runOnStart: ["cache:warm"],
    queue: { name: "jobs" },
  },
  devServer: { tasks: true },
  $development: { tasks: { runOnStart: ["db:seed"] } },
})
