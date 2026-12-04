import type { Load } from "hamur/app"

export const load = (() => ({
  slow: new Promise<string>((resolve) => setTimeout(() => resolve("slow-value"), 100)),
})) satisfies Load
