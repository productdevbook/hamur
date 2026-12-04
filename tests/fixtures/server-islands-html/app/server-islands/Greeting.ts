export const propsSchema = {
  "~standard": {
    version: 1,
    vendor: "fixture",
    validate: (value: unknown) =>
      typeof (value as { who?: unknown }).who === "string"
        ? { value }
        : { issues: [{ message: "who must be a string", path: ["who"] }] },
  },
}

export default function Greeting({ who }: { who: string }): string {
  return `<p id="greeting">Hello ${who}</p>`
}
