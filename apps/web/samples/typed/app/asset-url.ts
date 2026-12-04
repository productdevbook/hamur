export const logoHref = new URL("./logo.svg", import.meta.url).href

export const iconHref = (name: string) => new URL(`./${name}.png`, import.meta.url).href
