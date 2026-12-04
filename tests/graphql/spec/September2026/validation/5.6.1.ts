import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 170: literals that coerce",
      source: `fragment goodBooleanArg on Arguments {
  booleanArgField(booleanArg: true)
}

fragment coercedIntIntoFloatArg on Arguments {
  # Note: The input coercion rules for Float allow Int literals.
  floatArgField(floatArg: 123)
}

query goodComplexDefaultValue($search: FindDogInput = { name: "Fido" }) {
  findDog(searchBy: $search) {
    name
  }
}

mutation addPet($pet: PetInput! = { cat: { name: "Brontie" } }) {
  addPet(pet: $pet) {
    name
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 171: values that do not coerce",
      source: `fragment stringIntoInt on Arguments {
  intArgField(intArg: "123")
}

query badComplexValue {
  findDog(searchBy: { name: 123 }) {
    name
  }
}

mutation oneOfWithNoFields {
  addPet(pet: {}) {
    name
  }
}

mutation oneOfWithTwoFields($dog: DogInput) {
  addPet(pet: { cat: { name: "Brontie" }, dog: $dog }) {
    name
  }
}

mutation listOfOneOfWithNullableVariable($dog: DogInput) {
  addPets(pets: [{ dog: $dog }]) {
    name
  }
}
`,
      errors: [
        { message: 'Int cannot represent non-integer value: "123"', at: ['"123"'] },
        { message: "String cannot represent a non string value: 123", at: ["123 }"] },
        { message: 'OneOf Input Object "PetInput" must specify exactly one key.', at: ["{}"] },
        {
          message: 'OneOf Input Object "PetInput" must specify exactly one key.',
          at: ['{ cat: { name: "Brontie" }, dog'],
        },
        {
          rule: "5.8.5",
          message: 'Variable "$dog" of type "DogInput" used in position expecting type "DogInput".',
          at: ["$dog", ["$dog", 2]],
        },
        {
          rule: "5.8.5",
          message: 'Variable "$dog" of type "DogInput" used in position expecting type "DogInput".',
          at: [
            ["$dog", 3],
            ["$dog", 4],
          ],
        },
      ],
    },
    {
      name: "a null item in a list of non-null values (derived from the formal specification)",
      source: `{
  booleanList(booleanListArg: [true, null])
}
`,
      errors: [{ message: 'Expected value of type "Boolean!", found null.', at: ["null"] }],
    },
    {
      name: "an enum value the type does not have, without suggestions",
      source: `{
  dog {
    doesKnowCommand(dogCommand: SITT)
  }
}
`,
      errors: [{ message: 'Value "SITT" does not exist in "DogCommand" enum.', at: ["SITT"] }],
    },
    {
      name: "an enum value the type does not have, with suggestions",
      options: { suggestions: true },
      source: `{
  dog {
    doesKnowCommand(dogCommand: SITT)
  }
}
`,
      errors: [{ message: 'Value "SITT" does not exist in "DogCommand" enum. Did you mean "SIT"?', at: ["SITT"] }],
    },
  ],
} satisfies RuleCases
