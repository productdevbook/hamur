export const HAMUR_E5575 = {
  code: "HAMUR_E5575",
  message:
    'Database "{name}" has one connection, which db.transaction holds; a storage call on it inside the transaction would wait for the transaction. Use storage before or after the transaction, or mount it on another connection (storage.<mount>.connection)',
} as const
