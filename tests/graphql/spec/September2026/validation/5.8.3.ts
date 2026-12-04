import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 183: a variable the operation defines",
      source: `query variableIsDefined($atOtherHomes: Boolean) {
  dog {
    isHouseTrained(atOtherHomes: $atOtherHomes)
  }
}
`,
    },
    {
      name: "Example № 185: a variable used in a fragment and defined by the operation",
      source: `query variableIsDefinedUsedInSingleFragment($atOtherHomes: Boolean) {
  dog {
    ...isHouseTrainedFragment
  }
}

fragment isHouseTrainedFragment on Dog {
  isHouseTrained(atOtherHomes: $atOtherHomes)
}
`,
    },
    {
      name: "Example № 188: a fragment used by two operations that both define the variable",
      source: `query houseTrainedQueryOne($atOtherHomes: Boolean) {
  dog {
    ...isHouseTrainedFragment
  }
}

query houseTrainedQueryTwo($atOtherHomes: Boolean) {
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
      name: "Counter Example № 184: a variable the operation does not define",
      source: `query variableIsNotDefined {
  dog {
    isHouseTrained(atOtherHomes: $atOtherHomes)
  }
}
`,
      errors: [
        {
          message: 'Variable "$atOtherHomes" is not defined by operation "variableIsNotDefined".',
          at: ["$atOtherHomes", "query variableIsNotDefined"],
        },
      ],
    },
    {
      name: "Counter Example № 186: an undefined variable used in a fragment",
      source: `query variableIsNotDefinedUsedInSingleFragment {
  dog {
    ...isHouseTrainedFragment
  }
}

fragment isHouseTrainedFragment on Dog {
  isHouseTrained(atOtherHomes: $atOtherHomes)
}
`,
      errors: [
        {
          message: 'Variable "$atOtherHomes" is not defined by operation "variableIsNotDefinedUsedInSingleFragment".',
          at: ["$atOtherHomes", "query variableIsNotDefinedUsedInSingleFragment"],
        },
      ],
    },
    {
      name: "Counter Example № 187: an undefined variable used in a nested fragment",
      source: `query variableIsNotDefinedUsedInNestedFragment {
  dog {
    ...outerHouseTrainedFragment
  }
}

fragment outerHouseTrainedFragment on Dog {
  ...isHouseTrainedFragment
}

fragment isHouseTrainedFragment on Dog {
  isHouseTrained(atOtherHomes: $atOtherHomes)
}
`,
      errors: [
        {
          message: 'Variable "$atOtherHomes" is not defined by operation "variableIsNotDefinedUsedInNestedFragment".',
          at: ["$atOtherHomes", "query variableIsNotDefinedUsedInNestedFragment"],
        },
      ],
    },
    {
      name: "Counter Example № 189: a fragment used by an operation that does not define the variable",
      source: `query houseTrainedQueryOne($atOtherHomes: Boolean) {
  dog {
    ...isHouseTrainedFragment
  }
}

query houseTrainedQueryTwoNotDefined {
  dog {
    ...isHouseTrainedFragment
  }
}

fragment isHouseTrainedFragment on Dog {
  isHouseTrained(atOtherHomes: $atOtherHomes)
}
`,
      errors: [
        {
          message: 'Variable "$atOtherHomes" is not defined by operation "houseTrainedQueryTwoNotDefined".',
          at: [["$atOtherHomes", 2], "query houseTrainedQueryTwoNotDefined"],
        },
      ],
    },
  ],
} satisfies RuleCases
