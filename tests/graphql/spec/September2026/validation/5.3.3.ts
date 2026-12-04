import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 134: no selection on a scalar",
      source: `fragment scalarSelection on Dog {
  barkVolume
}
`,
    },
    {
      name: "Example № 139: a selection on an object",
      source: `query directQueryOnObjectWithSubFields {
  human {
    name
  }
}
`,
    },
    {
      name: "Example № 140: an empty selection on an object",
      source: `query directQueryOnObjectWithEmptySelection {
  human {}
}
`,
    },
    {
      name: "Hamur: an empty selection on an interface and a union",
      source: `{
  pet {}
  catOrDog {}
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 135: a selection on a scalar",
      source: `fragment scalarSelectionsNotAllowedOnInt on Dog {
  barkVolume {
    sinceWhen
  }
}
`,
      errors: [
        {
          message: 'Field "barkVolume" must not have a selection since type "Int" has no subfields.',
          at: ["{\n    sinceWhen"],
        },
      ],
    },
    {
      name: "Counter Example № 136: an empty selection on a scalar",
      source: `fragment scalarEmptySelectionsNotAllowedOnInt on Dog {
  barkVolume {}
}
`,
      errors: [
        {
          message: 'Field "barkVolume" must not have a selection since type "Int" has no subfields.',
          at: ["{}"],
        },
      ],
    },
    {
      name: "Counter Example № 138: no selection on an object, an interface and a union",
      source: `query directQueryOnObjectWithoutSubFields {
  human
}

query directQueryOnInterfaceWithoutSubFields {
  pet
}

query directQueryOnUnionWithoutSubFields {
  catOrDog
}
`,
      errors: [
        { message: 'Field "human" of type "Human" must have a selection of subfields.', at: ["human"] },
        { message: 'Field "pet" of type "Pet" must have a selection of subfields.', at: ["pet\n}"] },
        { message: 'Field "catOrDog" of type "CatOrDog" must have a selection of subfields.', at: ["catOrDog"] },
      ],
    },
  ],
} satisfies RuleCases
