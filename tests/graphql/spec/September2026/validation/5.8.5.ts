import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 197: a non-null list into a list",
      source: `query nonNullListToList($nonNullBooleanList: [Boolean]!) {
  arguments {
    booleanListArgField(booleanListArg: $nonNullBooleanList)
  }
}
`,
    },
    {
      name: "Example № 199: non-null variables in OneOf fields",
      source: `mutation addCat($cat: CatInput!) {
  addPet(pet: { cat: $cat }) {
    name
  }
}

mutation addCatWithDefault($cat: CatInput! = { name: "Brontie" }) {
  addPet(pet: { cat: $cat }) {
    name
  }
}
`,
    },
    {
      name: "Example № 201: a nullable variable into an argument that has a default",
      source: `query booleanArgQueryWithDefault($booleanArg: Boolean) {
  arguments {
    optionalNonNullBooleanArgField(optionalBooleanArg: $booleanArg)
  }
}
`,
    },
    {
      name: "Example № 202: a nullable variable with a default into a non-null argument",
      source: `query booleanArgQueryWithDefault($booleanArg: Boolean = true) {
  arguments {
    nonNullBooleanArgField(nonNullBooleanArg: $booleanArg)
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 194: an Int into a Boolean",
      source: `query intCannotGoIntoBoolean($intArg: Int) {
  arguments {
    booleanArgField(booleanArg: $intArg)
  }
}
`,
      errors: [
        {
          message: 'Variable "$intArg" of type "Int" used in position expecting type "Boolean".',
          at: ["$intArg", ["$intArg", 2]],
        },
      ],
    },
    {
      name: "Counter Example № 195: a list into a singular value",
      source: `query booleanListCannotGoIntoBoolean($booleanListArg: [Boolean]) {
  arguments {
    booleanArgField(booleanArg: $booleanListArg)
  }
}
`,
      errors: [
        {
          message: 'Variable "$booleanListArg" of type "[Boolean]" used in position expecting type "Boolean".',
          at: ["$booleanListArg", ["$booleanListArg", 2]],
        },
      ],
    },
    {
      name: "Counter Example № 196: a nullable variable into a non-null argument",
      source: `query booleanArgQuery($booleanArg: Boolean) {
  arguments {
    nonNullBooleanArgField(nonNullBooleanArg: $booleanArg)
  }
}
`,
      errors: [
        {
          message: 'Variable "$booleanArg" of type "Boolean" used in position expecting type "Boolean!".',
          at: ["$booleanArg", ["$booleanArg", 2]],
        },
      ],
    },
    {
      name: "Counter Example № 198: a nullable list into a non-null list",
      source: `query listToNonNullList($booleanList: [Boolean]) {
  arguments {
    nonNullBooleanListField(nonNullBooleanListArg: $booleanList)
  }
}
`,
      errors: [
        {
          message: 'Variable "$booleanList" of type "[Boolean]" used in position expecting type "[Boolean]!".',
          at: ["$booleanList", ["$booleanList", 2]],
        },
      ],
    },
    {
      name: "Counter Example № 200: a nullable variable in a OneOf field",
      source: `mutation addNullableCat($cat: CatInput) {
  addPet(pet: { cat: $cat }) {
    name
  }
}
`,
      errors: [
        {
          message: 'Variable "$cat" of type "CatInput" used in position expecting type "CatInput".',
          at: ["$cat", ["$cat", 2]],
        },
      ],
    },
  ],
} satisfies RuleCases
