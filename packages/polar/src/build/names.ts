import type { ResolvedPolarOptions } from "../options.ts"

const union = (names: Iterable<string>): string =>
  [...new Set(names)].map((name) => JSON.stringify(name)).join(" | ") || "never"

/** `.hamur/types/polar.d.ts`, the names behind `ProductName`, `BenefitName` and `MeterName`. */
export function nameTypes({ products, meters }: ResolvedPolarOptions): string {
  return [
    'declare module "@hamur/polar" {',
    "  interface HamurPolar {",
    `    product: ${union(Object.keys(products))};`,
    `    benefit: ${union(Object.values(products).flatMap(({ benefits }) => benefits))};`,
    `    meter: ${union(meters)};`,
    "  }",
    "}",
    "",
    "export {};",
    "",
  ].join("\n")
}
