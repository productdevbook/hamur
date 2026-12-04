import { resolvePeer, type PeerBuild } from "./peers.ts"

const { rootDir, specifiers, build } = JSON.parse(process.argv[2]!) as {
  rootDir: string
  specifiers: string[]
  build: PeerBuild
}
const files = await Promise.all(specifiers.map((specifier) => resolvePeer(rootDir, specifier, build)))
console.log(JSON.stringify(Object.fromEntries(specifiers.map((specifier, i) => [specifier, files[i] ?? null]))))
