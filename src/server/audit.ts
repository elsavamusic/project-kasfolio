import type { DB } from "@/db/client";
import { auditLogs } from "@/db/schema";

type Executor = Pick<DB, "insert">;

/** Catat siapa mengubah apa, sebelum dan sesudah (AC-110). */
export async function audit(
  db: Executor,
  entry: {
    workspaceId: string | null;
    userId: string;
    action: "create" | "update" | "delete" | "restore" | "archive" | "unarchive" | "merge" | "revert";
    entityType: string;
    entityId: string;
    before?: unknown;
    after?: unknown;
  },
) {
  await db.insert(auditLogs).values({
    workspaceId: entry.workspaceId,
    userId: entry.userId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    beforeData: entry.before === undefined ? null : JSON.parse(JSON.stringify(entry.before)),
    afterData: entry.after === undefined ? null : JSON.parse(JSON.stringify(entry.after)),
  });
}
