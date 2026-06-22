import express from "express";
import cors from "cors";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { encodeCursor, decodeCursor } from "./cursor.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "..", "db", "demo.sqlite");

const db = new DatabaseSync(DB_PATH);

const app = express();
app.use(cors());
app.use(express.json());

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

app.get("/api/products", (req, res) => {
  try {
    let limit = parseInt(req.query.limit, 10);
    if (!Number.isFinite(limit) || limit <= 0) limit = DEFAULT_LIMIT;
    limit = Math.min(limit, MAX_LIMIT);

    const category =
      req.query.category && req.query.category !== "all" ? req.query.category : null;
    const cursor = decodeCursor(req.query.cursor);

    const whereClauses = [];
    const params = [];

    if (category) {
      whereClauses.push("category = ?");
      params.push(category);
    }
    if (cursor) {
      whereClauses.push("(created_at, id) < (?, ?)");
      params.push(cursor.created_at, cursor.id);
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";
    params.push(limit + 1);

    const sql = `
      SELECT id, name, category, price_cents, created_at, updated_at
      FROM products
      ${whereSql}
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `;

    const rows = db.prepare(sql).all(...params);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor =
      hasMore && pageRows.length > 0 ? encodeCursor(pageRows[pageRows.length - 1]) : null;

    res.json({ data: pageRows, next_cursor, has_more: hasMore });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/categories", (_req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT category, count(*) AS count FROM products GROUP BY category ORDER BY category ASC`
      )
      .all();
    res.json({ data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Demo-only endpoint: simulate "50 new products get added while you browse"
// so you can see, live, that pagination doesn't break.
app.post("/api/demo/insert-batch", (req, res) => {
  try {
    const count = parseInt(req.body?.count, 10) || 50;
    const insert = db.prepare(
      `INSERT INTO products (name, category, price_cents, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    const now = new Date().toISOString();
    const categories = [
      "Electronics", "Home & Kitchen", "Books", "Clothing", "Sports & Outdoors",
    ];
    db.exec("BEGIN");
    for (let i = 0; i < count; i++) {
      insert.run(
        `Just Added Product ${Date.now()}_${i}`,
        categories[i % categories.length],
        1999,
        now,
        now
      );
    }
    db.exec("COMMIT");
    res.json({ inserted: count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Demo API (SQLite) listening on http://localhost:${PORT}`);
});
