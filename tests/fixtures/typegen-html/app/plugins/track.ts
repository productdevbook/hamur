import { definePlugin } from "hamur/app"

export default definePlugin(() => {
  const track = (event: string, props?: Record<string, string>) => `${event}:${Object.keys(props ?? {}).length}`
  return { provide: { track } }
})
