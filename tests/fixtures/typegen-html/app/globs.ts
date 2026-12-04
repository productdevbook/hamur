export const lazy: Record<string, () => Promise<unknown>> = import.meta.glob("./pages/*.ts")
export const lazyTyped: Record<string, () => Promise<{ default: string }>> = import.meta.glob<{ default: string }>(
  ["./pages/*.ts", "!./pages/index.ts"],
  { eager: false },
)
export const eager: Record<string, { default: string }> = import.meta.glob<{ default: string }>("./pages/*.ts", {
  eager: true,
})
export const raw: Record<string, string> = import.meta.glob<string>("./*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
  base: "./",
  exhaustive: true,
})
export const picked: Record<string, () => Promise<string>> = import.meta.glob<string>("./*.svg", {
  query: "?url",
  import: "default",
})
