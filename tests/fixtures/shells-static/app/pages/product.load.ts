import { greet } from "#server"

export function load() {
  return { title: "Lamp", greeting: greet("guest") }
}
