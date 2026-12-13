import { createRouter } from "../../packages/hamur/src/router/router.ts"

const PATTERNS = 10_000
const HITS_PER_PATTERN = 19

const fail = (message: string): never => {
  process.stderr.write(`router: ${message}\n`)
  process.exit(1)
}

const patternOf = (i: number) => {
  switch (i % 4) {
    case 0:
      return `/s${i}/page`
    case 1:
      return `/p${i}/:id`
    case 2:
      return `/m${i}/file-:name.json`
    default:
      return `/c${i}/**:rest`
  }
}

const router = createRouter<string>()
for (let i = 0; i < PATTERNS; i++) {
  const pattern = patternOf(i)
  router.insert(pattern, pattern)
}

const expectHit = (path: string, pattern: string, params: Record<string, string | string[]>) => {
  const found = router.match(path)
  if (found?.data !== pattern) fail(`${path} matched ${found?.data ?? "nothing"}, not ${pattern}`)
  const want = JSON.stringify(params)
  if (JSON.stringify(found!.params) !== want) fail(`${path} gave params ${JSON.stringify(found!.params)}, not ${want}`)
}

for (let i = 0; i < PATTERNS; i++) {
  const pattern = patternOf(i)
  for (let k = 0; k < HITS_PER_PATTERN; k++) {
    switch (i % 4) {
      case 0:
        expectHit(`/s${i}/page`, pattern, {})
        break
      case 1:
        expectHit(`/p${i}/${k}`, pattern, { id: String(k) })
        break
      case 2:
        expectHit(`/m${i}/file-${k}.json`, pattern, { name: String(k) })
        break
      default:
        expectHit(`/c${i}/a/${k}`, pattern, { rest: ["a", String(k)] })
    }
  }
}

for (let i = 0; i < PATTERNS; i++) {
  const path = `/x${i}/none`
  const found = router.match(path)
  if (found) fail(`${path} matched ${found.data}`)
}
