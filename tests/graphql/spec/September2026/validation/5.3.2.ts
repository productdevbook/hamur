import type { RuleCases } from "./types.ts"

const aliases = "Use different aliases on the fields to fetch both if this was intentional."

export default {
  valid: [
    {
      name: "Example № 128: identical fields and aliases merge",
      source: `fragment mergeIdenticalFields on Dog {
  name
  name
}

fragment mergeIdenticalAliasesAndFields on Dog {
  otherName: name
  otherName: name
}
`,
    },
    {
      name: "Example № 130: identical arguments, values and variables merge",
      source: `fragment mergeIdenticalFieldsWithIdenticalArgs on Dog {
  doesKnowCommand(dogCommand: SIT)
  doesKnowCommand(dogCommand: SIT)
}

fragment mergeIdenticalFieldsWithIdenticalValues on Dog {
  doesKnowCommand(dogCommand: $dogCommand)
  doesKnowCommand(dogCommand: $dogCommand)
}
`,
    },
    {
      name: "Example № 132: different fields on different object types are safe",
      source: `fragment safeDifferingFields on Pet {
  ... on Dog {
    volume: barkVolume
  }
  ... on Cat {
    volume: meowVolume
  }
}

fragment safeDifferingArgs on Pet {
  ... on Dog {
    doesKnowCommand(dogCommand: SIT)
  }
  ... on Cat {
    doesKnowCommand(catCommand: JUMP)
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 129: an alias that conflicts with a field name",
      source: `fragment conflictingBecauseAlias on Dog {
  name: nickname
  name
}
`,
      errors: [
        {
          message: `Fields "name" conflict because "nickname" and "name" are different fields. ${aliases}`,
          at: ["name: nickname", "name\n}"],
        },
      ],
    },
    {
      name: "Counter Example № 131: differing arguments",
      source: `fragment conflictingArgsOnValues on Dog {
  doesKnowCommand(dogCommand: SIT)
  doesKnowCommand(dogCommand: HEEL)
}

fragment conflictingArgsValueAndVar on Dog {
  doesKnowCommand(dogCommand: SIT)
  doesKnowCommand(dogCommand: $dogCommand)
}

fragment conflictingArgsWithVars on Dog {
  doesKnowCommand(dogCommand: $varOne)
  doesKnowCommand(dogCommand: $varTwo)
}

fragment differingArgs on Dog {
  doesKnowCommand(dogCommand: SIT)
  doesKnowCommand
}
`,
      errors: [
        {
          message: `Fields "doesKnowCommand" conflict because they have differing arguments. ${aliases}`,
          at: ["doesKnowCommand(dogCommand: SIT)", "doesKnowCommand(dogCommand: HEEL)"],
        },
        {
          message: `Fields "doesKnowCommand" conflict because they have differing arguments. ${aliases}`,
          at: [["doesKnowCommand(dogCommand: SIT)", 2], "doesKnowCommand(dogCommand: $dogCommand)"],
        },
        {
          message: `Fields "doesKnowCommand" conflict because they have differing arguments. ${aliases}`,
          at: ["doesKnowCommand(dogCommand: $varOne)", "doesKnowCommand(dogCommand: $varTwo)"],
        },
        {
          message: `Fields "doesKnowCommand" conflict because they have differing arguments. ${aliases}`,
          at: [["doesKnowCommand(dogCommand: SIT)", 3], "doesKnowCommand\n}"],
        },
      ],
    },
    {
      name: "Counter Example № 133: leaf types that differ",
      source: `fragment conflictingDifferingResponses on Pet {
  ... on Dog {
    someValue: nickname
  }
  ... on Cat {
    someValue: meowVolume
  }
}
`,
      errors: [
        {
          message: `Fields "someValue" conflict because they return conflicting types "String" and "Int". ${aliases}`,
          at: ["someValue: nickname", "someValue: meowVolume"],
        },
      ],
    },
    {
      name: "conflicts found below a pair of merging fields",
      source: `{
  dog {
    name
    owner {
      value: name
    }
  }
  dog {
    owner {
      value: pets {
        name
      }
    }
  }
}
`,
      errors: [
        {
          message: `Fields "dog" conflict because subfields "owner" conflict because subfields "value" conflict because "name" and "pets" are different fields. ${aliases}`,
          at: ["dog {\n    name", ["dog {", 2]],
        },
      ],
    },
  ],
} satisfies RuleCases
