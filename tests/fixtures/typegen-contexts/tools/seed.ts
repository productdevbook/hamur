export const rows: number = (await Bun.file("rows.json").json()).length
