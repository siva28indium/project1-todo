import { Prisma } from "@prisma/client";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../db", () => ({
  prisma: {
    todo: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn()
    }
  }
}));

import { app } from "../app";
import { prisma } from "../db";

const mockTodo = {
  id: "cltest000000000",
  title: "Test todo",
  eventType: null,
  completed: false,
  createdAt: new Date("2024-01-01T00:00:00Z")
};

/** Creates a Prisma P2025 "record not found" error */
function p2025() {
  return new Prisma.PrismaClientKnownRequestError("Record not found", {
    code: "P2025",
    clientVersion: "0.0.0"
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

describe("GET /api/health", () => {
  it("returns ok:true", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});

// ---------------------------------------------------------------------------
// GET /api/todos
// ---------------------------------------------------------------------------

describe("GET /api/todos", () => {
  it("returns the list of todos ordered by createdAt desc", async () => {
    vi.mocked(prisma.todo.findMany).mockResolvedValue([mockTodo] as any);
    const res = await request(app).get("/api/todos");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe("Test todo");
    expect(vi.mocked(prisma.todo.findMany)).toHaveBeenCalledWith({
      orderBy: { createdAt: "desc" }
    });
  });

  it("returns an empty array when no todos exist", async () => {
    vi.mocked(prisma.todo.findMany).mockResolvedValue([]);
    const res = await request(app).get("/api/todos");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 500 on database error", async () => {
    vi.mocked(prisma.todo.findMany).mockRejectedValue(new Error("DB down"));
    const res = await request(app).get("/api/todos");
    expect(res.status).toBe(500);
    expect(res.body.error).toBe("Internal server error");
  });
});

// ---------------------------------------------------------------------------
// GET /api/todos/:id
// ---------------------------------------------------------------------------

describe("GET /api/todos/:id", () => {
  it("returns the matching todo", async () => {
    vi.mocked(prisma.todo.findUnique).mockResolvedValue(mockTodo as any);
    const res = await request(app).get(`/api/todos/${mockTodo.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(mockTodo.id);
  });

  it("returns 404 when the todo does not exist", async () => {
    vi.mocked(prisma.todo.findUnique).mockResolvedValue(null);
    const res = await request(app).get("/api/todos/nonexistent");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Todo not found");
  });

  it("returns 500 on database error", async () => {
    vi.mocked(prisma.todo.findUnique).mockRejectedValue(new Error("DB down"));
    const res = await request(app).get(`/api/todos/${mockTodo.id}`);
    expect(res.status).toBe(500);
  });
});

// ---------------------------------------------------------------------------
// POST /api/todos
// ---------------------------------------------------------------------------

describe("POST /api/todos", () => {
  it("creates a todo with a title", async () => {
    vi.mocked(prisma.todo.create).mockResolvedValue(mockTodo as any);
    const res = await request(app).post("/api/todos").send({ title: "Test todo" });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("Test todo");
    expect(vi.mocked(prisma.todo.create)).toHaveBeenCalledWith({
      data: { title: "Test todo", eventType: null }
    });
  });

  it("creates a todo with an eventType", async () => {
    const withEvent = { ...mockTodo, eventType: "work" };
    vi.mocked(prisma.todo.create).mockResolvedValue(withEvent as any);
    const res = await request(app).post("/api/todos").send({ title: "Work task", eventType: "work" });
    expect(res.status).toBe(201);
    expect(res.body.eventType).toBe("work");
    expect(vi.mocked(prisma.todo.create)).toHaveBeenCalledWith({
      data: { title: "Work task", eventType: "work" }
    });
  });

  it("trims whitespace from title before saving", async () => {
    vi.mocked(prisma.todo.create).mockResolvedValue(mockTodo as any);
    await request(app).post("/api/todos").send({ title: "  Test todo  " });
    expect(vi.mocked(prisma.todo.create)).toHaveBeenCalledWith({
      data: { title: "Test todo", eventType: null }
    });
  });

  it("returns 400 when title is missing", async () => {
    const res = await request(app).post("/api/todos").send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("returns 400 when title is an empty string", async () => {
    const res = await request(app).post("/api/todos").send({ title: "" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when title is only whitespace", async () => {
    const res = await request(app).post("/api/todos").send({ title: "   " });
    expect(res.status).toBe(400);
  });

  it("returns 400 when eventType is an empty string", async () => {
    const res = await request(app).post("/api/todos").send({ title: "Valid", eventType: "" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when title is not a string", async () => {
    const res = await request(app).post("/api/todos").send({ title: 42 });
    expect(res.status).toBe(400);
  });

  it("returns 500 on database error", async () => {
    vi.mocked(prisma.todo.create).mockRejectedValue(new Error("DB down"));
    const res = await request(app).post("/api/todos").send({ title: "Valid" });
    expect(res.status).toBe(500);
  });
});

// ---------------------------------------------------------------------------
// PATCH /api/todos/:id
// ---------------------------------------------------------------------------

describe("PATCH /api/todos/:id", () => {
  it("updates the title", async () => {
    const updated = { ...mockTodo, title: "Updated" };
    vi.mocked(prisma.todo.update).mockResolvedValue(updated as any);
    const res = await request(app)
      .patch(`/api/todos/${mockTodo.id}`)
      .send({ title: "Updated" });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe("Updated");
  });

  it("toggles completed to true", async () => {
    const updated = { ...mockTodo, completed: true };
    vi.mocked(prisma.todo.update).mockResolvedValue(updated as any);
    const res = await request(app)
      .patch(`/api/todos/${mockTodo.id}`)
      .send({ completed: true });
    expect(res.status).toBe(200);
    expect(res.body.completed).toBe(true);
  });

  it("clears eventType when set to null", async () => {
    const updated = { ...mockTodo, eventType: null };
    vi.mocked(prisma.todo.update).mockResolvedValue(updated as any);
    const res = await request(app)
      .patch(`/api/todos/${mockTodo.id}`)
      .send({ eventType: null });
    expect(res.status).toBe(200);
    expect(res.body.eventType).toBeNull();
  });

  it("returns 400 when body is empty", async () => {
    const res = await request(app).patch(`/api/todos/${mockTodo.id}`).send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("No fields provided to update");
  });

  it("returns 400 when title is an empty string", async () => {
    const res = await request(app)
      .patch(`/api/todos/${mockTodo.id}`)
      .send({ title: "" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when completed is not a boolean", async () => {
    const res = await request(app)
      .patch(`/api/todos/${mockTodo.id}`)
      .send({ completed: "yes" });
    expect(res.status).toBe(400);
  });

  it("returns 404 when the todo does not exist (P2025)", async () => {
    vi.mocked(prisma.todo.update).mockRejectedValue(p2025());
    const res = await request(app)
      .patch("/api/todos/nonexistent")
      .send({ title: "New title" });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Todo not found");
  });

  it("returns 500 on unexpected database error", async () => {
    vi.mocked(prisma.todo.update).mockRejectedValue(new Error("DB down"));
    const res = await request(app)
      .patch(`/api/todos/${mockTodo.id}`)
      .send({ title: "New title" });
    expect(res.status).toBe(500);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/todos/:id
// ---------------------------------------------------------------------------

describe("DELETE /api/todos/:id", () => {
  it("deletes a todo and returns 204", async () => {
    vi.mocked(prisma.todo.delete).mockResolvedValue(mockTodo as any);
    const res = await request(app).delete(`/api/todos/${mockTodo.id}`);
    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
  });

  it("returns 404 when the todo does not exist (P2025)", async () => {
    vi.mocked(prisma.todo.delete).mockRejectedValue(p2025());
    const res = await request(app).delete("/api/todos/nonexistent");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Todo not found");
  });

  it("returns 500 on unexpected database error", async () => {
    vi.mocked(prisma.todo.delete).mockRejectedValue(new Error("DB down"));
    const res = await request(app).delete(`/api/todos/${mockTodo.id}`);
    expect(res.status).toBe(500);
  });
});
