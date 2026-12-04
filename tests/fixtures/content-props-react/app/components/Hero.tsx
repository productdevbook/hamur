import type { StandardSchemaV1 } from "hamur/server"

export interface HeroProps {
  title: string
  subtitle?: string
}

export const propsSchema: StandardSchemaV1<unknown, HeroProps> = {
  "~standard": {
    version: 1,
    vendor: "content-props",
    validate(value) {
      const data = value as Record<string, unknown>
      if (typeof data.title !== "string") return { issues: [{ message: "Expected string", path: ["title"] }] }
      return { value: { title: data.title, ...(typeof data.subtitle === "string" ? { subtitle: data.subtitle } : {}) } }
    },
  },
}

export default function Hero({ title }: HeroProps): string {
  return title
}
