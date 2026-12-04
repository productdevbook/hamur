import type { LoadContext } from "hamur/app"

export function load({ event }: LoadContext) {
  const user = /(?:^|;\s*)user=([^;]*)/.exec(event?.request.headers.get("cookie") ?? "")?.[1] ?? "guest"
  return { title: "Lamp", greeting: new Promise<string>((resolve) => setTimeout(() => resolve(`Hello ${user}`), 300)) }
}
