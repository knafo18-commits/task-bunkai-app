import { getDb } from "./db";
import { Task } from "./types";

export async function initSchema() {
  const sql = getDb();
  await sql`
    CREATE TABLE IF NOT EXISTS tasks (
      id          TEXT        PRIMARY KEY,
      title       TEXT        NOT NULL,
      status      TEXT        NOT NULL DEFAULT 'designing',
      stage       INTEGER     NOT NULL DEFAULT 1,
      updated_at  TEXT        NOT NULL,
      tags        JSONB       NOT NULL DEFAULT '[]',
      current_flow  JSONB     NOT NULL DEFAULT '[]',
      improved_flow JSONB     NOT NULL DEFAULT '[]'
    )
  `;
}

export async function getAllTasks(): Promise<Task[]> {
  const sql = getDb();
  const rows = await sql`SELECT * FROM tasks ORDER BY updated_at DESC`;
  return rows.map(rowToTask);
}

export async function getTask(id: string): Promise<Task | null> {
  const sql = getDb();
  const rows = await sql`SELECT * FROM tasks WHERE id = ${id}`;
  if (rows.length === 0) return null;
  return rowToTask(rows[0]);
}

export async function upsertTask(task: Task): Promise<Task> {
  const sql = getDb();
  const rows = await sql`
    INSERT INTO tasks (id, title, status, stage, updated_at, tags, current_flow, improved_flow)
    VALUES (
      ${task.id},
      ${task.title},
      ${task.status},
      ${task.stage},
      ${task.updatedAt},
      ${JSON.stringify(task.tags)},
      ${JSON.stringify(task.currentFlow)},
      ${JSON.stringify(task.improvedFlow ?? [])}
    )
    ON CONFLICT (id) DO UPDATE SET
      title         = EXCLUDED.title,
      status        = EXCLUDED.status,
      stage         = EXCLUDED.stage,
      updated_at    = EXCLUDED.updated_at,
      tags          = EXCLUDED.tags,
      current_flow  = EXCLUDED.current_flow,
      improved_flow = EXCLUDED.improved_flow
    RETURNING *
  `;
  return rowToTask(rows[0]);
}

export async function deleteTask(id: string): Promise<void> {
  const sql = getDb();
  await sql`DELETE FROM tasks WHERE id = ${id}`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rowToTask(row: any): Task {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    stage: row.stage,
    updatedAt: row.updated_at,
    tags: row.tags,
    currentFlow: row.current_flow,
    improvedFlow: row.improved_flow,
  };
}
