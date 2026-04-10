import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, Route, Routes, useParams } from "react-router-dom";

type Todo = {
  id: string;
  title: string;
  eventType: string | null;
  completed: boolean;
  createdAt: string;
};

type SortColumn = "title" | "eventType" | "completed" | "createdAt";
type SortDirection = "asc" | "desc";

const eventOptions = ["personal", "work", "shopping", "health", "other"];

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    },
    ...init
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: unknown } | null;
    const err = data?.error;
    let message = "Request failed";
    if (typeof err === "string") {
      message = err;
    } else if (err && typeof err === "object") {
      const flat = err as { formErrors?: string[]; fieldErrors?: Record<string, string[]> };
      const parts = [
        ...(flat.formErrors ?? []),
        ...Object.entries(flat.fieldErrors ?? {}).flatMap(([field, msgs]) =>
          msgs.map((m) => `${field}: ${m}`)
        )
      ];
      message = parts.join("; ") || "Validation failed";
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

function TodoPage() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editEventType, setEditEventType] = useState("");
  const [sortBy, setSortBy] = useState<SortColumn>("createdAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const activeCount = useMemo(() => todos.filter((todo) => !todo.completed).length, [todos]);
  const sortedTodos = useMemo(() => {
    const dir = sortDirection === "asc" ? 1 : -1;
    return [...todos].sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title) * dir;
      if (sortBy === "eventType") return (a.eventType ?? "").localeCompare(b.eventType ?? "") * dir;
      if (sortBy === "completed") return (Number(a.completed) - Number(b.completed)) * dir;
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir;
    });
  }, [todos, sortBy, sortDirection]);

  function onSort(column: SortColumn) {
    if (sortBy === column) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(column);
    setSortDirection("asc");
  }

  function sortIndicator(column: SortColumn) {
    if (sortBy !== column) return "↕";
    return sortDirection === "asc" ? "↑" : "↓";
  }

  async function loadTodos() {
    try {
      setError("");
      const data = await api<Todo[]>("/api/todos");
      setTodos(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load todos");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTodos();
  }, []);

  async function createTodo(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await api<Todo>("/api/todos", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          eventType: eventType || undefined
        })
      });
      setTitle("");
      setEventType("");
      await loadTodos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create todo");
    }
  }

  async function toggleComplete(todo: Todo) {
    try {
      await api<Todo>(`/api/todos/${todo.id}`, {
        method: "PATCH",
        body: JSON.stringify({ completed: !todo.completed })
      });
      await loadTodos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update todo");
    }
  }

  async function deleteTodo(id: string) {
    try {
      await api<void>(`/api/todos/${id}`, { method: "DELETE" });
      await loadTodos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete todo");
    }
  }

  function startEdit(todo: Todo) {
    setEditingId(todo.id);
    setEditTitle(todo.title);
    setEditEventType(todo.eventType ?? "");
  }

  async function saveEdit() {
    if (!editingId || !editTitle.trim()) return;
    try {
      await api<Todo>(`/api/todos/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editTitle.trim(),
          eventType: editEventType || null
        })
      });
      setEditingId(null);
      setEditTitle("");
      setEditEventType("");
      await loadTodos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save todo");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-8">
      <header className="mb-8 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 p-6 text-white shadow-md">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">TaskFlow Todo Dashboard</h1>
        <p className="mt-2 text-indigo-100">Keep your daily plans clear, sorted, and under control.</p>
        <span className="mt-4 inline-block rounded-full bg-white/20 px-3 py-1 text-sm font-medium">
          {activeCount} active tasks
        </span>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {error ? <p className="rounded-md bg-red-100 p-2 text-sm text-red-700">{error}</p> : null}
          {loading ? <p className="text-slate-600">Loading todos...</p> : null}

          {!loading && todos.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-300 p-6 text-center text-slate-500">
              Nothing here yet. Add your first todo.
            </p>
          ) : null}

          {!loading && sortedTodos.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="px-4 py-3">
                      <button className="font-semibold" onClick={() => onSort("title")} type="button">
                        Title {sortIndicator("title")}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button className="font-semibold" onClick={() => onSort("eventType")} type="button">
                        Event Type {sortIndicator("eventType")}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button className="font-semibold" onClick={() => onSort("completed")} type="button">
                        Completed {sortIndicator("completed")}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button className="font-semibold" onClick={() => onSort("createdAt")} type="button">
                        Created At {sortIndicator("createdAt")}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {sortedTodos.map((todo) => (
                    <tr key={todo.id} className="align-top">
                      <td className="px-4 py-3">
                        {editingId === todo.id ? (
                          <input
                            className="w-full rounded-md border border-slate-300 px-3 py-2 outline-none ring-indigo-300 focus:ring"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                          />
                        ) : (
                          <span className={todo.completed ? "text-slate-400 line-through" : "text-slate-800"}>{todo.title}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {editingId === todo.id ? (
                          <select
                            value={editEventType}
                            onChange={(e) => setEditEventType(e.target.value)}
                            className="w-full rounded-md border border-slate-300 px-3 py-2 outline-none ring-indigo-300 focus:ring"
                          >
                            <option value="">No event type</option>
                            {eventOptions.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        ) : (
                          todo.eventType ?? "None"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <label className="inline-flex items-center gap-2 text-slate-700">
                          <input type="checkbox" checked={todo.completed} onChange={() => void toggleComplete(todo)} className="h-4 w-4" />
                          {todo.completed ? "Done" : "Open"}
                        </label>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{new Date(todo.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3">
                        {editingId === todo.id ? (
                          <div className="flex flex-wrap gap-2">
                            <button className="rounded-md bg-emerald-600 px-2 py-1 text-sm text-white" onClick={() => void saveEdit()} type="button">
                              Save
                            </button>
                            <button className="rounded-md border border-slate-300 px-2 py-1 text-sm" onClick={() => setEditingId(null)} type="button">
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            <button className="rounded-md border border-slate-300 px-2 py-1 text-sm" onClick={() => startEdit(todo)} type="button">
                              Edit
                            </button>
                            <Link className="rounded-md border border-slate-300 px-2 py-1 text-sm" to={`/todos/${todo.id}`}>
                              View
                            </Link>
                            <button
                              className="rounded-md bg-red-600 px-2 py-1 text-sm text-white"
                              onClick={() => void deleteTodo(todo.id)}
                              type="button"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        <aside className="h-fit rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-6">
          <h2 className="mb-1 text-lg font-semibold text-slate-900">Add Todo</h2>
          <p className="mb-4 text-sm text-slate-500">Create a task with an optional event type.</p>
          <form onSubmit={createTodo} className="grid gap-3">
            <label className="text-sm font-medium text-slate-700" htmlFor="title">
              Title
            </label>
            <input
              id="title"
              className="rounded-md border border-slate-300 px-3 py-2 outline-none ring-indigo-300 focus:ring"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Buy groceries"
            />
            <label className="text-sm font-medium text-slate-700" htmlFor="eventType">
              Event Type
            </label>
            <select
              id="eventType"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 outline-none ring-indigo-300 focus:ring"
            >
              <option value="">No event type</option>
              {eventOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <button className="rounded-md bg-indigo-600 px-3 py-2 font-medium text-white hover:bg-indigo-500" type="submit">
              Add Todo
            </button>
          </form>
        </aside>
      </section>
    </main>
  );
}

function TodoDetailPage() {
  const { id } = useParams();
  const [todo, setTodo] = useState<Todo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const data = await api<Todo>(`/api/todos/${id}`);
        setTodo(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load todo");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-10">
      <Link to="/" className="text-sm text-indigo-700 hover:underline">
        Back to list
      </Link>
      {loading ? <p className="mt-4">Loading...</p> : null}
      {error ? <p className="mt-4 text-red-700">{error}</p> : null}
      {todo ? (
        <article className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-2xl font-semibold">{todo.title}</h2>
          <p className="mt-2 text-slate-600">Completed: {todo.completed ? "Yes" : "No"}</p>
          <p className="mt-1 text-slate-600">Event type: {todo.eventType ?? "None"}</p>
        </article>
      ) : null}
    </main>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<TodoPage />} />
      <Route path="/todos/:id" element={<TodoDetailPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
