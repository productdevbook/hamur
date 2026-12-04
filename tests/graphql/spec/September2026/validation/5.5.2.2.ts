import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "fragments that spread each other without a cycle (derived from Example № 150)",
      source: `{
  dog {
    ...fragmentOne
  }
}

fragment fragmentOne on Dog {
  name
  ...fragmentTwo
}

fragment fragmentTwo on Dog {
  owner {
    name
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 158: two fragments that spread each other",
      source: `{
  dog {
    ...nameFragment
  }
}

fragment nameFragment on Dog {
  name
  ...barkVolumeFragment
}

fragment barkVolumeFragment on Dog {
  barkVolume
  ...nameFragment
}
`,
      errors: [
        {
          message: 'Cannot spread fragment "nameFragment" within itself via "barkVolumeFragment".',
          at: ["...barkVolumeFragment", ["...nameFragment", 2]],
        },
      ],
    },
    {
      name: "Counter Example № 160: a cycle through a nested field",
      source: `{
  dog {
    ...dogFragment
  }
}

fragment dogFragment on Dog {
  name
  owner {
    ...ownerFragment
  }
}

fragment ownerFragment on Human {
  name
  pets {
    ...dogFragment
  }
}
`,
      errors: [
        {
          message: 'Cannot spread fragment "dogFragment" within itself via "ownerFragment".',
          at: ["...ownerFragment", ["...dogFragment", 2]],
        },
      ],
    },
    {
      name: "a fragment that spreads itself (derived from the formal specification)",
      source: `{
  dog {
    ...loop
  }
}

fragment loop on Dog {
  ...loop
}
`,
      errors: [{ message: 'Cannot spread fragment "loop" within itself.', at: [["...loop", 2]] }],
    },
  ],
} satisfies RuleCases
