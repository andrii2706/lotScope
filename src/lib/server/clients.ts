import type { CurrentUser } from "@/types/auth";
import type { ClientEvent, ClientOwnerOption, ClientStatus, ClientSummary, ClientWish } from "@/types/clients";
import { query } from "./db.ts";
import { INTERACTION_SQL, isChannel, isEventKind, normalizeWish } from "../shared/clients.ts";
import { normalizeOutcome, outcomeKindFor } from "../shared/outcome.ts";

export interface ClientScope {
  all: boolean;
  userId: string;
  teamId: string | null;
}

export function clientScope(user: CurrentUser): ClientScope {
  return {
    all: user.role === "admin" || user.role === "superadmin",
    userId: user.id,
    teamId: user.role === "lead" ? (user.teamId ?? "") : null,
  };
}

export function clientScopeSql(alias: string, from: number): string {
  return `($${from}::boolean or ${alias}.owner_id = $${from + 1} or ($${from + 2}::text is not null and exists (select 1 from users m where m.id = ${alias}.owner_id and m.team_id = $${from + 2})))`;
}

export function clientScopeParams(scope: ClientScope): [boolean, string, string | null] {
  return [scope.all, scope.userId, scope.teamId];
}

export function canAssign(user: CurrentUser): boolean {
  return user.role === "admin" || user.role === "lead" || user.role === "superadmin";
}

export async function ownerOptions(user: CurrentUser): Promise<ClientOwnerOption[]> {
  if (!canAssign(user)) return [{ id: user.id, name: user.name }];
  const team = user.role === "lead" ? (user.teamId ?? "") : null;
  return query<ClientOwnerOption>(
    `select id, name from users where company_id = $1 and active and role in ('admin', 'lead', 'manager', 'user')
       and ($2::text is null or team_id = $2 or id = $3) order by name`,
    [user.companyId, team, user.id],
  );
}

export async function ownerAllowed(user: CurrentUser, ownerId: string): Promise<boolean> {
  if (ownerId === user.id) return true;
  return (await ownerOptions(user)).some((o) => o.id === ownerId);
}

export interface ClientRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  messenger: string;
  instagram: string;
  source: string;
  status: ClientStatus;
  wish: Partial<ClientWish>;
  note: string;
  owner_id: string | null;
  owner_name: string | null;
  created_at: Date;
  updated_at: Date;
  status_at: Date;
  reports: number;
  next_step: string | null;
  next_at: Date | null;
  last_contact: Date | null;
  last_attempt: Date | null;
  last_kind: string | null;
  channel: string | null;
  outcome: unknown;
}

export const CLIENT_SELECT = `select c.id, c.name, c.phone, c.email, c.messenger, c.instagram, c.source, c.channel, c.status, c.wish, c.note, c.owner_id, u.name as owner_name, c.outcome,
       c.created_at, c.updated_at, c.status_at,
       (select count(*)::int from reports r where r.client_id = c.id) as reports,
       (select e.next_step from client_events e where e.client_id = c.id and not e.next_done and e.next_at is not null order by e.next_at limit 1) as next_step,
       (select e.next_at from client_events e where e.client_id = c.id and not e.next_done and e.next_at is not null order by e.next_at limit 1) as next_at,
       (select max(e.happened_at) from client_events e where e.client_id = c.id and e.kind in ${INTERACTION_SQL}) as last_contact,
       (select e.kind from client_events e where e.client_id = c.id and e.kind in ${INTERACTION_SQL} order by e.happened_at desc limit 1) as last_kind,
       (select max(e.happened_at) from client_events e where e.client_id = c.id and e.kind = 'missed') as last_attempt
  from clients c left join users u on u.id = c.owner_id`;

export function rowToClient(r: ClientRow): ClientSummary {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    email: r.email,
    messenger: r.messenger,
    instagram: r.instagram,
    source: r.source,
    status: r.status,
    wish: normalizeWish(r.wish),
    note: r.note,
    ownerId: r.owner_id,
    ownerName: r.owner_name,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
    statusAt: r.status_at.toISOString(),
    reports: r.reports,
    nextStep: r.next_step ?? "",
    nextAt: r.next_at ? r.next_at.toISOString() : null,
    lastContactAt: r.last_contact ? r.last_contact.toISOString() : null,
    lastAttemptAt: r.last_attempt ? r.last_attempt.toISOString() : null,
    lastContactKind: isEventKind(r.last_kind) ? r.last_kind : null,
    channel: isChannel(r.channel) ? r.channel : "",
    outcome: outcomeKindFor(r.status) ? normalizeOutcome(r.outcome) : null,
  };
}

export async function findClient(user: CurrentUser, id: string): Promise<ClientSummary | null> {
  const rows = await query<ClientRow>(`${CLIENT_SELECT} where c.id = $1 and c.company_id = $2 and ${clientScopeSql("c", 3)}`, [
    id,
    user.companyId,
    ...clientScopeParams(clientScope(user)),
  ]);
  return rows[0] ? rowToClient(rows[0]) : null;
}

export interface EventRow {
  id: string;
  kind: ClientEvent["kind"];
  body: string;
  happened_at: Date;
  next_step: string;
  next_at: Date | null;
  next_done: boolean;
  author: string;
  user_id: string | null;
}

export function rowToEvent(r: EventRow, files: { id: string; event_id: string | null; name: string; media_type: string }[], clientId: string): ClientEvent {
  return {
    id: r.id,
    kind: r.kind,
    body: r.body,
    happenedAt: r.happened_at.toISOString(),
    nextStep: r.next_step,
    nextAt: r.next_at ? r.next_at.toISOString() : null,
    nextDone: r.next_done,
    author: r.author,
    userId: r.user_id,
    files: files.filter((f) => f.event_id === r.id).map((f) => ({ id: f.id, name: f.name, mediaType: f.media_type, url: `/api/clients/${clientId}/files/${f.id}` })),
  };
}

export function parseWhen(v: unknown): Date | null {
  if (typeof v !== "string" || !v) return null;
  const ms = Date.parse(v);
  if (!Number.isFinite(ms)) return null;
  const year = new Date(ms).getUTCFullYear();
  return year >= 2000 && year <= 2100 ? new Date(ms) : null;
}
