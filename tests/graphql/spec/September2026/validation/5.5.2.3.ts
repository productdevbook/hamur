import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "5.5.2.3.1 Example № 161: an object spread in its own scope",
      source: `fragment dogFragment on Dog {
  ... on Dog {
    barkVolume
  }
}
`,
    },
    {
      name: "5.5.2.3.2 Example № 163: an interface spread in an object that implements it",
      source: `fragment petNameFragment on Pet {
  name
}

fragment interfaceWithinObjectFragment on Dog {
  ...petNameFragment
}
`,
    },
    {
      name: "5.5.2.3.2 Example № 164: a union spread in a member object",
      source: `fragment catOrDogNameFragment on CatOrDog {
  ... on Cat {
    meowVolume
  }
}

fragment unionWithObjectFragment on Dog {
  ...catOrDogNameFragment
}
`,
    },
    {
      name: "5.5.2.3.3 Example № 165: object spreads in abstract scope",
      source: `fragment petFragment on Pet {
  name
  ... on Dog {
    barkVolume
  }
}

fragment catOrDogFragment on CatOrDog {
  ... on Cat {
    meowVolume
  }
}
`,
    },
    {
      name: "5.5.2.3.4 Example № 167: abstract spreads in abstract scope",
      source: `fragment unionWithInterface on Pet {
  ...dogOrHumanFragment
}

fragment dogOrHumanFragment on DogOrHuman {
  ... on Dog {
    barkVolume
  }
}
`,
    },
    {
      name: "Example № 169: an interface spread in the interface it implements",
      extraSchema: `interface Node {
  id: ID!
}

interface Resource implements Node {
  id: ID!
  url: String
}
`,
      source: `fragment interfaceWithInterface on Node {
  ...resourceFragment
}

fragment resourceFragment on Resource {
  url
}
`,
    },
  ],
  invalid: [
    {
      name: "5.5.2.3.1 Counter Example № 162: an object spread in another object's scope",
      source: `fragment catInDogFragmentInvalid on Dog {
  ... on Cat {
    meowVolume
  }
}
`,
      errors: [
        {
          message: 'Fragment cannot be spread here as objects of type "Dog" can never be of type "Cat".',
          at: ["... on Cat"],
        },
      ],
    },
    {
      name: "5.5.2.3.3 Counter Example № 166: object spreads that cannot apply",
      source: `fragment sentientFragment on Sentient {
  ... on Dog {
    barkVolume
  }
}

fragment humanOrAlienFragment on HumanOrAlien {
  ... on Cat {
    meowVolume
  }
}
`,
      errors: [
        {
          message: 'Fragment cannot be spread here as objects of type "Sentient" can never be of type "Dog".',
          at: ["... on Dog"],
        },
        {
          message: 'Fragment cannot be spread here as objects of type "HumanOrAlien" can never be of type "Cat".',
          at: ["... on Cat"],
        },
      ],
    },
    {
      name: "5.5.2.3.4 Counter Example № 168: interfaces without a common object",
      source: `fragment nonIntersectingInterfaces on Pet {
  ...sentientFragment
}

fragment sentientFragment on Sentient {
  name
}
`,
      errors: [
        {
          message:
            'Fragment "sentientFragment" cannot be spread here as objects of type "Pet" can never be of type "Sentient".',
          at: ["...sentientFragment"],
        },
      ],
    },
  ],
} satisfies RuleCases
