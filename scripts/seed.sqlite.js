import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "..", "db", "demo.sqlite");
const TOTAL_PRODUCTS = 200_000;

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

const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;
const NOW_MS = Date.now();

function randomCreatedAt() {
  return new Date(NOW_MS - randInt(0, TWO_YEARS_MS));
}

function main() {
  console.log(`Creating SQLite demo DB at ${DB_PATH}`);
  const db = new DatabaseSync(DB_PATH);

  const schema = readFileSync(
    path.join(__dirname, "..", "db", "schema.sqlite.sql"),
    "utf8"
  );
  db.exec(schema);
  db.exec("DELETE FROM products"); // idempotent: re-running resets the demo data

  const insert = db.prepare(
    `INSERT INTO products (name, category, price_cents, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`
  );

  console.log(`Seeding ${TOTAL_PRODUCTS.toLocaleString()} products in one transaction...`);
  const start = Date.now();

  db.exec("BEGIN TRANSACTION");
  try {
    for (let i = 0; i < TOTAL_PRODUCTS; i++) {
      const name = `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
      const category = pick(CATEGORIES);
      const priceCents = randInt(199, 49999);
      const createdAt = randomCreatedAt();
      const updatedAt =
        Math.random() < 0.15
          ? new Date(createdAt.getTime() + randInt(0, NOW_MS - createdAt.getTime()))
          : createdAt;

      insert.run(
        name,
        category,
        priceCents,
        createdAt.toISOString(),
        updatedAt.toISOString()
      );

      if ((i + 1) % 50_000 === 0) {
        console.log(`  ${(i + 1).toLocaleString()} / ${TOTAL_PRODUCTS.toLocaleString()}`);
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  console.log(`Done in ${elapsed}s.`);

  const { count } = db.prepare("SELECT count(*) AS count FROM products").get();
  console.log(`Total rows: ${count.toLocaleString()}`);

  db.close();
}

main();
