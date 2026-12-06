const WORDS = ["memo", "chunk", "minify", "compress", "content", "key", "entry", "build"]

export function sentence(seed: number, length: number): string {
  const words: string[] = []
  for (let i = 0; i < length; i++) words.push(WORDS[(seed + i * 7) % WORDS.length]!)
  return words.join(" ")
}

export function card(title: string, body: string): string {
  return `<article class="card"><h2>${title}</h2><p>${body}</p></article>`
}
