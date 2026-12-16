import { defineConfig, env } from "hamur"

export default defineConfig(({ dev }) => ({
  framework: "react",
  scheduledTasks: {
    "*/15 * * * *": "cache:warm",
    "0 9 * * 1": "report",
    "@daily": ["reports:clean", "report"],
  },
  tasks: {
    http: { token: env("TASKS_TOKEN") },
    runOnStart: dev ? ["cache:warm", "db:seed"] : ["cache:warm"],
    queue: { name: "jobs" },
  },
  devServer: { tasks: true },
}))
