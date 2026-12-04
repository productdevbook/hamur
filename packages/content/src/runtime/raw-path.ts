/** `/blog/x` is `/blog/x.md`, `/` is `/index.md`. */
export const rawPath = (path: string): string => (path === "/" ? "/index.md" : `${path.replace(/\/$/, "")}.md`)
