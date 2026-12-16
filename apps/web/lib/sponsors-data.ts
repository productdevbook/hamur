export interface Sponsor {
  login: string
  name: string
  avatar: string
  avatarSmall: string
}

export const SPONSORS: { generatedAt: string; sponsors: Sponsor[] } = {
  generatedAt: "2026-11-04T18:54:50.272Z",
  sponsors: [
    {
      login: "planmanager",
      name: "PLANFRED GmbH",
      avatar: "/sponsors/planmanager-64.webp",
      avatarSmall: "/sponsors/planmanager-40.webp",
    },
    {
      login: "hudgeon",
      name: "Doug Hudgeon",
      avatar: "/sponsors/hudgeon-64.webp",
      avatarSmall: "/sponsors/hudgeon-40.webp",
    },
    {
      login: "MatthiasZepper",
      name: "Matthias Zepper",
      avatar: "/sponsors/MatthiasZepper-64.webp",
      avatarSmall: "/sponsors/MatthiasZepper-40.webp",
    },
    {
      login: "jasonvanguard",
      name: "Jason Poulin",
      avatar: "/sponsors/jasonvanguard-64.webp",
      avatarSmall: "/sponsors/jasonvanguard-40.webp",
    },
    {
      login: "smtplabs",
      name: "Email Testing for Developers - SMTP Labs, Inc.",
      avatar: "/sponsors/smtplabs-64.webp",
      avatarSmall: "/sponsors/smtplabs-40.webp",
    },
    {
      login: "ddloophq",
      name: "DDLoop HQ",
      avatar: "/sponsors/ddloophq-64.webp",
      avatarSmall: "/sponsors/ddloophq-40.webp",
    },
  ],
}
