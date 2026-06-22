import "dotenv/config";
import { Client } from "pg";
import { from as copyFrom } from "pg-copy-streams";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

const TOTAL_PRODUCTS = 200_000;
const BATCH_SIZE = 5_000; // rows generated per chunk pushed into the stream

const CATEGORIES = [
  "Electronics", "Home & Kitchen", "Books", "Clothing", "Sports & Outdoors",
  "Toys & Games", "Beauty & Personal Care", "Automotive", "Garden & Tools",
  "Office Supplies", "Pet Supplies", "Grocery", "Health & Wellness", "Footwear",
];

const ADJECTIVES = [
  "Premium", "Compact", "Wireless", "Eco-Friendly", "Heavy-Duty", "Portable",
  "Smart", "Classic", "Deluxe", "Lightweight", "Professional", "Everyday",
];

const NOUNS = [
  "Blender", "Backpack", "Headphones", "Desk Lamp", "Water Bottle", "Notebook",
  "Running Shoes", "Coffee Maker", "Yoga Mat", "Phone Case", "Keyboard",
  "Office Chair", "Garden Hose", "Pet Bed", "Vitamin Pack", "T-Shirt",
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

// Spread created_at over the last 2 years so "newest first" is meaningful,
// and so many rows legitimately share the same second (tests our tie-break
// on id in the pagination logic).
const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;
const NOW_MS = Date.now();

function randomCreatedAt() {
  const offset = randInt(0, TWO_YEARS_MS);
  return new Date(NOW_MS - offset);
}

// Escape a value for CSV-style COPY input (COPY ... WITH (FORMAT csv))
function csvEscape(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function* generateRows(total) {
  for (let i = 0; i < total; i++) {
    const name = `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
    const category = pick(CATEGORIES);
    const priceCents = randInt(199, 49999); // $1.99 - $499.99
    const createdAt = randomCreatedAt();
    // updated_at >= created_at; most products were never touched after creation
    const updatedAt =
      Math.random() < 0.15
        ? new Date(createdAt.getTime() + randInt(0, NOW_MS - createdAt.getTime()))
        : createdAt;

    yield [name, category, priceCents, createdAt.toISOString(), updatedAt.toISOString()];
  }
}

// An async generator that yields CSV text chunks, batch by batch,
// so we never hold all 200k rows in memory at once.
async function* csvChunks(total, batchSize) {
  let buffer = [];
  let count = 0;
  for (const row of generateRows(total)) {
    buffer.push(row.map(csvEscape).join(",") + "\n");
    count++;
    if (buffer.length >= batchSize) {
      yield buffer.join("");
      buffer = [];
      if (count % 50_000 === 0) {
        console.log(`  generated ${count.toLocaleString()} / ${total.toLocaleString()} rows...`);
      }
    }
  }
  if (buffer.length) yield buffer.join("");
}

async function main() {
  const connectionString = process.env.SEED_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("Set DATABASE_URL (or SEED_DATABASE_URL for Neon's direct connection)");
    process.exit(1);
  }

  const client = new Client({ connectionString });
  await client.connect();

  console.log("Ensuring schema exists...");
  const fs = await import("node:fs/promises");
  const schemaSql = await fs.readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  await client.query(schemaSql);

  console.log(`Seeding ${TOTAL_PRODUCTS.toLocaleString()} products via COPY...`);
  const start = Date.now();

  const copyStream = client.query(
    copyFrom(
      `COPY products (name, category, price_cents, created_at, updated_at)
       FROM STDIN WITH (FORMAT csv)`
    )
  );

  const source = Readable.from(csvChunks(TOTAL_PRODUCTS, BATCH_SIZE));
  await pipeline(source, copyStream);

  const elapsedSec = ((Date.now() - start) / 1000).toFixed(2);
  console.log(`Done. Inserted ${TOTAL_PRODUCTS.toLocaleString()} rows in ${elapsedSec}s.`);

  const { rows } = await client.query("SELECT count(*)::int AS count FROM products");
  console.log(`Total rows in table now: ${rows[0].count.toLocaleString()}`);

  await client.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
