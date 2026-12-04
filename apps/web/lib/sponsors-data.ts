export interface Sponsor {
  login: string
  name: string
  avatar: string
}

export const SPONSORS: { generatedAt: string; sponsors: Sponsor[] } = {
  generatedAt: "2026-11-04T18:54:50.272Z",
  sponsors: [
    {
      login: "planmanager",
      name: "PLANFRED GmbH",
      avatar: "/sponsors/planmanager.png",
    },
    {
      login: "hudgeon",
      name: "Doug Hudgeon",
      avatar: "/sponsors/hudgeon.jpg",
    },
    {
      login: "MatthiasZepper",
      name: "Matthias Zepper",
      avatar: "/sponsors/MatthiasZepper.png",
    },
    {
      login: "jasonvanguard",
      name: "Jason Poulin",
      avatar: "/sponsors/jasonvanguard.png",
    },
    {
      login: "smtplabs",
      name: "Email Testing for Developers - SMTP Labs, Inc.",
      avatar: "/sponsors/smtplabs.png",
    },
    {
      login: "ddloophq",
      name: "DDLoop HQ",
      avatar: "/sponsors/ddloophq.png",
    },
  ],
}
