import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 191: a variable used in a fragment of the operation",
      source: `query variableUsedInFragment($atOtherHomes: Boolean) {
  dog {
    ...isHouseTrainedFragment
  }
}

fragment isHouseTrainedFragment on Dog {
  isHouseTrained(atOtherHomes: $atOtherHomes)
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 190: a variable nobody uses",
      source: `query variableUnused($atOtherHomes: Boolean) {
  dog {
    isHouseTrained
  }
}
`,
      errors: [
        { message: 'Variable "$atOtherHomes" is never used in operation "variableUnused".', at: ["$atOtherHomes"] },
      ],
    },
    {
      name: "Counter Example № 192: a fragment that does not use the variable",
      source: `query variableNotUsedWithinFragment($atOtherHomes: Boolean) {
  dog {
    ...isHouseTrainedWithoutVariableFragment
  }
}

fragment isHouseTrainedWithoutVariableFragment on Dog {
  isHouseTrained
}
`,
      errors: [
        {
          message: 'Variable "$atOtherHomes" is never used in operation "variableNotUsedWithinFragment".',
          at: ["$atOtherHomes"],
        },
      ],
    },
    {
      name: "Counter Example № 193: an operation with an extra variable",
      source: `query queryWithUsedVar($atOtherHomes: Boolean) {
  dog {
    ...isHouseTrainedFragment
  }
}

query queryWithExtraVar($atOtherHomes: Boolean, $extra: Int) {
  dog {
    ...isHouseTrainedFragment
  }
}

fragment isHouseTrainedFragment on Dog {
  isHouseTrained(atOtherHomes: $atOtherHomes)
}
`,
      errors: [{ message: 'Variable "$extra" is never used in operation "queryWithExtraVar".', at: ["$extra"] }],
    },
  ],
} satisfies RuleCases
