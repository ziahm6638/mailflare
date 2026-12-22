"use client";

import { useEffect, useState } from "react";
import { useSidebar } from "@/components/sidebar-state";
import { TasksFrame, TasksLayout } from "./layout";
import { CalendarDays, CheckCircle2, Clock, Inbox, List, ListChecks, Plus, RefreshCw, Star, Trash2 } from "@/components/icons";
import { Button, Checkbox, Dialog, DialogContent, DialogTitle, Input, Label, Textarea, confirmDestructive } from "@/design-system";
import type { Task } from "./routes";

type Draft = Omit<Task, "revision" | "id">;
const filters = [
	["Open", Inbox], ["Today", CalendarDays], ["Overdue", Clock], ["Starred", Star], ["Completed", CheckCircle2],
] as const;
type Filter = typeof filters[number][0];

function localDay() {
	const now = new Date();
	return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

async function request<T = { tasks: Task[] }>(method = "GET", data?: unknown) {
	const response = await fetch("/api/tasks", {
		method, cache: "no-store",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	const result = await response.json() as T & { error?: string };
	if (!response.ok) throw new Error(result.error || "Could not save. Try again.");
	return result;
}

function Tasks() {
	const { minimal, mobileOpen, toggle } = useSidebar();
	const [tasks, setTasks] = useState<Task[]>([]);
	const [filter, setFilter] = useState<Filter>("Open");
	const [list, setList] = useState("");
	const [search, setSearch] = useState("");
	const [draft, setDraft] = useState<Task | Draft | null>(null);
	const [busy, setBusy] = useState(true);
	const [error, setError] = useState("");
	const [today, setToday] = useState(localDay);

	async function refresh() {
		setBusy(true);
		setError("");
		try {
			setTasks((await request()).tasks);
		} catch {
			setError("Could not load tasks. Check your connection and refresh.");
		} finally {
			setBusy(false);
		}
	}

	useEffect(() => {
		void refresh();
		const timer = setInterval(() => setToday(localDay()), 60000);
		return () => clearInterval(timer);
	}, []);

	async function save(value: Task | Draft, remove = false) {
		if (remove && !(await confirmDestructive({ message: "Delete this task permanently?", confirmLabel: "Delete" }))) return;
		setBusy(true);
		setError("");
		try {
			if (remove && "id" in value) {
				await request("DELETE", { id: value.id, revision: value.revision });
				setTasks(items => items.filter(item => item.id !== value.id));
			} else {
				const { task } = await request<{ task: Task }>("id" in value ? "PUT" : "POST", value);
				setTasks(items => [task, ...items.filter(item => item.id !== task.id)]);
				if (draft) {
					setSearch("");
					setList(activeList ? task.list : "");
					setFilter(task.done ? "Completed" : "Open");
				}
			}
			setDraft(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not save task.");
		} finally {
			setBusy(false);
		}
	}

	const lists = [...new Set(tasks.map(task => task.list))].sort();
	const activeList = lists.includes(list) ? list : "";
	const scoped = tasks.filter(task => !activeList || task.list === activeList);
	const matches = (task: Task, view: Filter) => {
		if (view === "Completed") return task.done;
		if (task.done) return false;
		if (view === "Today") return task.due === today;
		if (view === "Overdue") return task.due !== "" && task.due < today;
		if (view === "Starred") return task.starred;
		return true;
	};
	const visible = scoped.filter(task => matches(task, filter) &&
		[task.title, task.notes, task.list].some(text => text.toLowerCase().includes(search.trim().toLowerCase())))
		.sort((a, b) => Number(b.starred) - Number(a.starred) || (a.due || "z").localeCompare(b.due || "z"));

	function add() {
		setError("");
		setDraft({ title: "", notes: "", list: activeList || "My tasks", due: filter === "Today" ? today : "", starred: filter === "Starred", done: false });
	}

	function navigate(change: () => void) {
		change();
		if (mobileOpen) toggle();
	}

	const navigation = (
		<>
			<Button aria-label="New task" title={minimal ? "New task" : undefined} variant="ghost" disabled={busy}
				className={`mb-4 hidden h-14 rounded-2xl bg-surface shadow-sm hover:shadow-lg md:flex ${minimal ? "w-full px-0" : "gap-3 px-5"}`}
				onClick={add}>
				<Plus size={22} />{!minimal && "New task"}
			</Button>
			<nav aria-label="Task views" className="flex flex-col gap-1">
				{filters.map(([name, Icon]) => (
					<Button key={name} variant="ghost" aria-pressed={filter === name} title={minimal ? name : undefined}
						className={`rounded-full text-fg-body aria-pressed:bg-accent-selected aria-pressed:font-semibold aria-pressed:text-accent-selected-fg ${minimal ? "px-0" : "justify-start gap-3 px-4"}`}
						onClick={() => navigate(() => setFilter(name))}>
						<Icon size={18} />
						<span className={minimal ? "sr-only" : undefined}>{name}</span>
						{!minimal && <span className="ml-auto text-xs tabular-nums">{scoped.filter(task => matches(task, name)).length}</span>}
					</Button>
				))}
			</nav>
			{lists.length > 0 && (minimal ? (
				<Button variant="ghost" className="mt-3 w-full rounded-full px-0" aria-label="Show task lists" title="Show task lists" onClick={toggle}>
					<List size={18} />
				</Button>
			) : (
				<nav aria-label="Task lists" className="mt-4 flex flex-col gap-1 border-t border-line pt-4">
					<h2 className="mb-1 px-4 text-xs font-semibold uppercase tracking-wide text-fg-muted">Lists</h2>
					{["", ...lists].map(name => (
						<Button key={name} variant="ghost" aria-pressed={activeList === name}
							className="justify-start gap-3 rounded-full px-4 text-fg-body aria-pressed:bg-accent-tint aria-pressed:text-accent"
							onClick={() => navigate(() => setList(name))}>
							<List size={18} className="shrink-0" /><span className="truncate">{name || "All lists"}</span>
						</Button>
					))}
				</nav>
			))}
		</>
	);

	return (
		<TasksFrame search={search} onSearch={setSearch} navigation={navigation}>
			<section className="flex min-h-0 flex-1 flex-col rounded-t-3xl bg-surface" aria-label="Tasks" aria-busy={busy}>
				<div className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
					<h1 className="min-w-0 flex-1 truncate text-lg sm:text-xl">Tasks · {filter}{activeList && " · " + activeList}</h1>
					<Button aria-label="Refresh tasks" variant="round" size="round" disabled={busy} onClick={refresh}><RefreshCw size={18} /></Button>
					<Button onClick={add} disabled={busy} className="px-3 md:hidden"><Plus size={18} />New task</Button>
				</div>
				<div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
					{error && !draft && <p className="mb-3 text-sm text-danger" role="alert">{error}</p>}
					<ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
						{visible.map(task => (
							<li key={task.id} className="flex items-center gap-3 px-4 py-3">
								<Checkbox className="size-5 cursor-pointer" aria-label={(task.done ? "Reopen " : "Complete ") + task.title}
									checked={task.done} disabled={busy} onChange={() => save({ ...task, done: !task.done })} />
								<Button variant="ghost" disabled={busy} onClick={() => { setError(""); setDraft(task); }}
									className="h-auto min-w-0 flex-1 flex-col items-start gap-1 whitespace-normal px-1 text-left">
									<span className={"w-full break-words " + (task.done ? "text-fg-muted line-through" : "")}>{task.title}</span>
									{task.notes && <span className="w-full truncate font-normal text-fg-secondary">{task.notes}</span>}
									<span className="flex w-full flex-wrap items-center gap-2 text-xs text-fg-muted">
										<span className="truncate">{task.list}</span>
										{task.due && <time dateTime={task.due} className={task.due < today && !task.done ? "text-danger" : "text-accent"}>
											{task.due === today ? "Today" : new Date(task.due + "T12:00").toLocaleDateString(undefined, { dateStyle: "medium" })}
										</time>}
									</span>
								</Button>
								<Button variant="round" size="round" aria-pressed={task.starred} aria-label={"Star " + task.title}
									disabled={busy} onClick={() => save({ ...task, starred: !task.starred })}>
									<Star size={20} className={task.starred ? "fill-current text-warning" : "text-fg-muted"} />
								</Button>
							</li>
						))}
						{!visible.length && <li className="flex flex-col items-center gap-3 px-4 py-12 text-center text-sm text-fg-secondary">
							<ListChecks size={36} className="text-accent" />
							{busy ? "Loading tasks…" : search ? "No matching tasks" : !tasks.length ? "Create your first task and give it a list name." : "No tasks in this view"}
						</li>}
					</ul>
					<a className="mt-6 inline-block text-xs text-fg-muted hover:underline" href="https://github.com/ziahm6638/mailflare" target="_blank" rel="noreferrer">Source code · AGPLv3</a>
				</div>
			</section>
			<Dialog open={!!draft} onOpenChange={open => { if (!busy && !open) { setDraft(null); setError(""); } }}>
				{draft && <DialogContent aria-describedby={undefined} className="max-h-dvh max-w-lg overflow-y-auto">
					<DialogTitle>{"id" in draft ? "Edit task" : "New task"}</DialogTitle>
					<form className="mt-4 space-y-4" onSubmit={event => { event.preventDefault(); void save(draft); }}>
						<Label className="block space-y-2">Title
							<Input autoFocus required maxLength={240} placeholder="What needs doing?" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} />
						</Label>
						<Label className="block space-y-2">Notes
							<Textarea rows={3} maxLength={4000} value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} />
						</Label>
						<div className="grid gap-4 sm:grid-cols-2">
							<Label className="block min-w-0 space-y-2">List
								<Input required maxLength={60} list="task-lists" placeholder="Choose or type a list" value={draft.list} onChange={e => setDraft({ ...draft, list: e.target.value })} />
								<datalist id="task-lists">{lists.map(name => <option key={name} value={name} />)}</datalist>
							</Label>
							<Label className="block min-w-0 space-y-2">Due date
								<Input type="date" value={draft.due} onChange={e => setDraft({ ...draft, due: e.target.value })} />
							</Label>
						</div>
						<Label className="flex items-center gap-2"><Checkbox checked={draft.starred} onChange={e => setDraft({ ...draft, starred: e.target.checked })} />Starred</Label>
						{error && <p role="alert" className="text-sm text-danger">{error}</p>}
						<div className="flex items-center gap-2 border-t border-line pt-4">
							{"id" in draft && <Button type="button" variant="ghost" className="px-2 text-danger" disabled={busy} onClick={() => save(draft, true)}><Trash2 size={16} />Delete</Button>}
							<Button type="button" variant="ghost" className="ml-auto px-3" disabled={busy} onClick={() => { setDraft(null); setError(""); }}>Cancel</Button>
							<Button type="submit" disabled={busy || !draft.title.trim() || !draft.list.trim()}>Save</Button>
						</div>
					</form>
				</DialogContent>}
			</Dialog>
		</TasksFrame>
	);
}

export default { layout: TasksLayout, tasks: Tasks };
