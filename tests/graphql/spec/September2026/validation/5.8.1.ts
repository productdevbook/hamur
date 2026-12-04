import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 179: the same variable name in different operations",
      source: `query A($atOtherHomes: Boolean) {
  ...HouseTrainedFragment
}

query B($atOtherHomes: Boolean) {
  ...HouseTrainedFragment
}

fragment HouseTrainedFragment on Query {
  dog {
    isHouseTrained(atOtherHomes: $atOtherHomes)
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 178: the same variable twice in one operation",
      source: `query houseTrainedQuery($atOtherHomes: Boolean, $atOtherHomes: Boolean) {
  dog {
    isHouseTrained(atOtherHomes: $atOtherHomes)
  }
}
`,
      errors: [
        {
          message: 'There can be only one variable named "$atOtherHomes".',
          at: ["$atOtherHomes", ["$atOtherHomes", 2]],
        },
      ],
    },
  ],
} satisfies RuleCases
