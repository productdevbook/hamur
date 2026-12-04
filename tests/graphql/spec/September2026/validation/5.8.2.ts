import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 181: scalars, input objects and lists of scalars",
      source: `query takesBoolean($atOtherHomes: Boolean) {
  dog {
    isHouseTrained(atOtherHomes: $atOtherHomes)
  }
}

query takesComplexInput($search: FindDogInput) {
  findDog(searchBy: $search) {
    name
  }
}

query TakesListOfBooleanBang($booleans: [Boolean!]) {
  booleanList(booleanListArg: $booleans)
}
`,
    },
  ],
  invalid: [
    {
      name: 'Counter Example № 182: objects, lists of interfaces and unions (the "# ..." bodies are not valid syntax and read "dog { name }")',
      source: `query takesCat($cat: Cat) {
  dog {
    name
  }
}

query takesDogBang($dog: Dog!) {
  dog {
    name
  }
}

query takesListOfPet($pets: [Pet]) {
  dog {
    name
  }
}

query takesCatOrDog($catOrDog: CatOrDog) {
  dog {
    name
  }
}
`,
      errors: [
        { message: 'Variable "$cat" cannot be non-input type "Cat".', at: ["Cat) {"] },
        { message: 'Variable "$dog" cannot be non-input type "Dog".', at: ["Dog!"] },
        { message: 'Variable "$pets" cannot be non-input type "Pet".', at: ["[Pet]"] },
        { message: 'Variable "$catOrDog" cannot be non-input type "CatOrDog".', at: ["CatOrDog)"] },
      ],
    },
  ],
} satisfies RuleCases
