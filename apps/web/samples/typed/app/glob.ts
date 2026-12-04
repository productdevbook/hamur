export const posts = import.meta.glob<string>("./posts/*.md", { query: "?raw", import: "default", eager: true })

export const sections = import.meta.glob(["./sections/*.ts", "!./sections/skip.ts"])

export const loadSection = (name: string) => sections[`./sections/${name}.ts`]?.()
