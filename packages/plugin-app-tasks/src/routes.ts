import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { pluginRecords as records } from "@/db/schema";
import { requireSessionUser } from "@/lib/api/auth";
import { isSameOriginRequest } from "@/lib/auth/origin";
import { getEnv } from "@/lib/cloudflare";
import { readJsonBody } from "@/lib/http/request";
import { newId } from "@/lib/ids";

const fields = z.object({
	title: z.string().trim().min(1).max(240),
	notes: z.string().trim().max(4000),
	list: z.string().trim().min(1).max(60),
	due: z.union([z.literal(""), z.iso.date()]),
	starred: z.boolean(),
	done: z.boolean(),
}).strict();
const identity = z.object({
	id: z.string().regex(/^tsk_[\w-]{21}$/),
	revision: z.number().int().positive(),
}).strict();
const update = fields.extend(identity.shape);
export type Task = z.infer<typeof update>;

const error = (message: string, status: number) => Response.json({ error: message }, { status });
const pluginId = "app-tasks";
const collection = "tasks";

async function handle(request: Request) {
	const env = getEnv();
	const auth = await requireSessionUser(env, request);
	if (auth.error) return auth.error;
	const db = getDb(env);
	const indexKey = auth.user.id;
	const scope = and(eq(records.pluginId, pluginId), eq(records.collection, collection), eq(records.indexKey, indexKey));

	if (request.method === "GET") {
		const rows = await db.select({ data: records.data }).from(records).where(scope).orderBy(desc(records.updatedAt));
		return Response.json({ tasks: rows.map(({ data }) => JSON.parse(data)) }, { headers: { "Cache-Control": "private, no-store" } });
	}

	if (!isSameOriginRequest(request)) return error("Invalid request origin", 403);
	const body = await readJsonBody(request, 32 * 1024).catch(() => null);
	if (request.method === "POST") {
		const parsed = fields.safeParse(body);
		if (!parsed.success) return error("Check the task title, list and date.", 400);
		const task = { ...parsed.data, id: newId("tsk"), revision: 1 };
		await db.insert(records).values({
			id: [pluginId, collection, task.id].join("/"), pluginId, collection, indexKey,
			recordId: task.id, data: JSON.stringify(task), sortValue: task.revision,
		});
		return Response.json({ task }, { status: 201 });
	}

	// Compare and increment the revision atomically so two devices cannot overwrite each other.
	const parsed = request.method === "DELETE" ? identity.safeParse(body) : update.safeParse(body);
	if (!parsed.success) return error("Invalid task.", 400);
	const { id, revision } = parsed.data;
	const match = and(scope, eq(records.recordId, id), eq(records.sortValue, revision));
	const conflict = () => error("This task changed or was deleted. Refresh and try again.", 409);
	if (request.method === "DELETE") {
		const [removed] = await db.delete(records).where(match).returning({ id: records.id });
		return removed ? Response.json({ id }) : conflict();
	}
	const task = { ...parsed.data, revision: revision + 1 };
	const [saved] = await db.update(records)
		.set({ data: JSON.stringify(task), sortValue: task.revision, updatedAt: new Date() })
		.where(match).returning({ id: records.id });
	return saved ? Response.json({ task }) : conflict();
}

export default { tasks: { GET: handle, POST: handle, PUT: handle, DELETE: handle } };
