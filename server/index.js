import express from "express";
import cors from "cors";
import { pool } from "./db.js";
import { encodeCursor, decodeCursor } from "./cursor.js";

const app = express();
app.use(cors());
app.use(express.json());

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

app.get("/api/products", async (req, res) => {
  try {
    let limit = parseInt(req.query.limit, 10);
    if (!Number.isFinite(limit) || limit <= 0) limit = DEFAULT_LIMIT;
    limit = Math.min(limit, MAX_LIMIT);

    const category = req.query.category && req.query.category !== "all"
      ? req.query.category
      : null;

    const cursor = decodeCursor(req.query.cursor);

    // We ask for one extra row (limit + 1). If we get it back, we know
    // there's a next page, without running a separate COUNT(*) query
    // (which would be slow on 200k+ rows and is unnecessary here).
    const params = [];
    const whereClauses = [];

    if (category) {
      params.push(category);
      whereClauses.push(`category = $${params.length}`);
    }

    if (cursor) {
      // Row-wise comparison: true keyset pagination on the (created_at, id)
      // tuple. This is what stays correct under concurrent inserts/updates,
      // and what lets Postgres use the composite index to seek directly
      // to this point instead of scanning from the top.
      params.push(cursor.created_at);
      params.push(cursor.id);
      whereClauses.push(
        `(created_at, id) < ($${params.length - 1}, $${params.length})`
      );
    }

    params.push(limit + 1);
    const limitParamIdx = params.length;

    const whereSql = whereClauses.length
      ? `WHERE ${whereClauses.join(" AND ")}`
      : "";

    const sql = `
      SELECT id, name, category, price_cents, created_at, updated_at
      FROM products
      ${whereSql}
      ORDER BY created_at DESC, id DESC
      LIMIT $${limitParamIdx}
    `;

    const { rows } = await pool.query(sql, params);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    const next_cursor =
      hasMore && pageRows.length > 0
        ? encodeCursor(pageRows[pageRows.length - 1])
        : null;

    res.json({
      data: pageRows,
      next_cursor,
      has_more: hasMore,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/categories", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT category, count(*)::int AS count
       FROM products
       GROUP BY category
       ORDER BY category ASC`
    );
    res.json({ data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
