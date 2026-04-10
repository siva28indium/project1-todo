import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";

const router = Router();

const createTodoSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  eventType: z.string().trim().min(1).optional()
});

const updateTodoSchema = z.object({
  title: z.string().trim().min(1).optional(),
  completed: z.boolean().optional(),
  eventType: z.union([z.string().trim().min(1), z.null()]).optional()
});

function isNotFound(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025"
  );
}

router.get("/", async (_req, res, next) => {
  try {
    const todos = await prisma.todo.findMany({
      orderBy: { createdAt: "desc" }
    });
    res.json(todos);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const todo = await prisma.todo.findUnique({ where: { id: req.params.id } });
    if (!todo) {
      res.status(404).json({ error: "Todo not found" });
      return;
    }
    res.json(todo);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  const parsed = createTodoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const { title, eventType } = parsed.data;
    const todo = await prisma.todo.create({
      data: { title, eventType: eventType ?? null }
    });
    res.status(201).json(todo);
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  const parsed = updateTodoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  if (Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "No fields provided to update" });
    return;
  }

  try {
    const todo = await prisma.todo.update({
      where: { id: req.params.id },
      data: parsed.data
    });
    res.json(todo);
  } catch (err) {
    if (isNotFound(err)) {
      res.status(404).json({ error: "Todo not found" });
      return;
    }
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await prisma.todo.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    if (isNotFound(err)) {
      res.status(404).json({ error: "Todo not found" });
      return;
    }
    next(err);
  }
});

export default router;
