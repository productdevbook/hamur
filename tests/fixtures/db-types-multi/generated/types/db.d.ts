declare module "@hamur/db" {
  interface HamurDatabases {
    analytics: {
      dialect: "postgres";
      tables: {
        events: { id: string; kind: string; at: Date; payload: unknown; hits: number | null; total: string | null };
      };
      inserts: {
        events: { id?: string; kind: string; at: Date; payload?: unknown; hits?: number | null; total?: string | null };
      };
    };
    shop: {
      dialect: "mysql";
      tables: {
        orders: { id: number | string; qty: number; note: string | null; paid_at: Date | null };
      };
      inserts: {
        orders: { id?: number | string; qty: number; note?: string | null; paid_at?: Date | null };
      };
    };
  }
}
export {};
