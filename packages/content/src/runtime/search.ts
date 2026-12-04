import type { SearchSection } from "./sections.ts"

/** An inverted index as JSON; `postings[i]` is `[section, title count, body count, …]` for `terms[i]`. */
export interface SearchIndex {
  version: 1
  sections: Array<Pick<SearchSection, "id" | "title" | "titles" | "level">>
  /** Token count of each section's title and of its content. */
  titleLengths: number[]
  bodyLengths: number[]
  avgTitleLength: number
  avgBodyLength: number
  /** Folded terms in code-unit order. */
  terms: string[]
  postings: number[][]
}

export interface SearchHit {
  id: string
  title: string
  titles: string[]
  level: number
  score: number
}

const K1 = 1.2
const B = 0.75
const TITLE_BOOST = 5
const PREFIX_WEIGHT = 0.5
const SEPARATORS = /[^\p{L}\p{N}]+/u

/** Lower case, then `normalize("NFD")` with the combining marks removed. */
export const fold = (text: string): string => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")

export const tokenize = (text: string): string[] => fold(text).split(SEPARATORS).filter(Boolean)

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

const mean = (values: readonly number[]): number =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0

/** The index of `sections`, each term counted apart in its title and its content. */
export function buildSearchIndex(sections: readonly SearchSection[]): SearchIndex {
  const found = new Map<string, number[]>()
  const titleLengths: number[] = []
  const bodyLengths: number[] = []
  sections.forEach((section, number) => {
    const counts = new Map<string, [number, number]>()
    const add = (token: string, field: 0 | 1): void => {
      let pair = counts.get(token)
      if (!pair) counts.set(token, (pair = [0, 0]))
      pair[field]++
    }
    const title = tokenize(section.title)
    const body = tokenize(section.content)
    for (const token of title) add(token, 0)
    for (const token of body) add(token, 1)
    titleLengths.push(title.length)
    bodyLengths.push(body.length)
    for (const [term, [inTitle, inBody]] of counts) {
      let list = found.get(term)
      if (!list) found.set(term, (list = []))
      list.push(number, inTitle, inBody)
    }
  })
  const terms = [...found.keys()].sort(compare)
  return {
    version: 1,
    sections: sections.map(({ id, title, titles, level }) => ({ id, title, titles, level })),
    titleLengths,
    bodyLengths,
    avgTitleLength: mean(titleLengths),
    avgBodyLength: mean(bodyLengths),
    terms,
    postings: terms.map((term) => found.get(term)!),
  }
}

function firstAtLeast(terms: readonly string[], token: string): number {
  let low = 0
  let high = terms.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (terms[middle]! < token) low = middle + 1
    else high = middle
  }
  return low
}

/** BM25 over the terms of `query`; the last term also matches by prefix, all its matches counting as one term. Hits are new objects, best first, ties in section order. */
export function searchIndex(index: SearchIndex, query: string, limit: number): SearchHit[] {
  const tokens = [...new Set(tokenize(query))]
  const total = index.sections.length
  const scores = new Map<number, number>()
  tokens.forEach((token, position) => {
    const matches: number[] = []
    const start = firstAtLeast(index.terms, token)
    if (position === tokens.length - 1) {
      for (let at = start; at < index.terms.length && index.terms[at]!.startsWith(token); at++) matches.push(at)
    } else if (index.terms[start] === token) {
      matches.push(start)
    }
    const counts = new Map<number, [number, number]>()
    for (const at of matches) {
      const postings = index.postings[at]!
      const weight = index.terms[at] === token ? 1 : PREFIX_WEIGHT
      for (let i = 0; i < postings.length; i += 3) {
        const pair = counts.get(postings[i]!) ?? [0, 0]
        counts.set(postings[i]!, [pair[0] + weight * postings[i + 1]!, pair[1] + weight * postings[i + 2]!])
      }
    }
    const idf = Math.log(1 + (total - counts.size + 0.5) / (counts.size + 0.5))
    for (const [section, [inTitle, inBody]] of counts) {
      const titleNorm = 1 - B + (B * index.titleLengths[section]!) / (index.avgTitleLength || 1)
      const bodyNorm = 1 - B + (B * index.bodyLengths[section]!) / (index.avgBodyLength || 1)
      const count = (TITLE_BOOST * inTitle) / titleNorm + inBody / bodyNorm
      scores.set(section, (scores.get(section) ?? 0) + (idf * count * (K1 + 1)) / (count + K1))
    }
  })
  return [...scores]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, limit)
    .map(([section, score]) => {
      const { id, title, titles, level } = index.sections[section]!
      return { id, title, titles: [...titles], level, score }
    })
}
