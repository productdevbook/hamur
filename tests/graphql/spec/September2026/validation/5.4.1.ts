import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 141: defined arguments on a field and a directive",
      source: `fragment argOnRequiredArg on Dog {
  doesKnowCommand(dogCommand: SIT)
}

fragment argOnOptional on Dog {
  isHouseTrained(atOtherHomes: true) @include(if: true)
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 142: an argument the field does not define",
      source: `fragment invalidArgName on Dog {
  doesKnowCommand(command: CLEAN_UP_HOUSE)
}
`,
      errors: [{ message: 'Unknown argument "command" on field "Dog.doesKnowCommand".', at: ["command:"] }],
    },
    {
      name: "Counter Example № 143: an argument the directive does not define",
      source: `fragment invalidArgName on Dog {
  isHouseTrained(atOtherHomes: true) @include(unless: false)
}
`,
      errors: [{ message: 'Unknown argument "unless" on directive "@include".', at: ["unless:"] }],
    },
    {
      name: "suggestions on name the closest arguments",
      options: { suggestions: true },
      source: `{
  dog {
    doesKnowCommand(dogComand: SIT)
  }
}
`,
      errors: [
        {
          message: 'Unknown argument "dogComand" on field "Dog.doesKnowCommand". Did you mean "dogCommand"?',
          at: ["dogComand:"],
        },
      ],
    },
    {
      name: "suggestions off name no argument the client did not write",
      source: `{
  dog {
    doesKnowCommand(dogComand: SIT)
  }
}
`,
      errors: [{ message: 'Unknown argument "dogComand" on field "Dog.doesKnowCommand".', at: ["dogComand:"] }],
    },
  ],
} satisfies RuleCases
