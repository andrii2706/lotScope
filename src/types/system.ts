export type DbKind = "connect" | "schema" | "conflict" | "missing" | "data" | "timeout" | "other";

export interface DbProblem {
  kind: DbKind;
  status: number;
  message: string;
  code: string;
}

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface ReportRow {
  id: string;
  user_id: string | null;
  author: string | null;
  body: Record<string, unknown>;
  created_at: Date;
  photos: number;
  client_id?: string | null;
  client_name?: string | null;
  share_token?: string | null;
  share_views?: number | null;
  share_viewed_at?: Date | null;
  bought_at?: string | null;
}

export interface PreparedPhoto {
  id: string;
  name: string;
  data: string;
  thumb: string;
  cover: string;
}
