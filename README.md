# 🚀 Product Browser - High Performance Cursor-Based Pagination

A scalable product browsing application built using **Node.js, Express.js, Neon PostgreSQL, SQLite, and Vanilla JavaScript** that demonstrates how to efficiently paginate through **200,000+ products** using **cursor-based (keyset) pagination**.

Unlike traditional OFFSET pagination, this project leverages composite indexes and cursor tokens to maintain consistent query performance regardless of dataset size.

---

## 📖 Overview

When datasets become large, traditional pagination using:

```sql
LIMIT 20 OFFSET 100000;
```

becomes increasingly slow because the database must scan and discard thousands of rows before returning results.

This project solves that problem using:

```sql
WHERE (created_at, id) < (?, ?)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

which allows PostgreSQL to directly utilize indexes and fetch results efficiently.

---

## ✨ Features

- Browse 200,000+ products
- Cursor-based (keyset) pagination
- Category filtering
- Stable sorting using `(created_at, id)`
- Neon PostgreSQL integration
- SQLite demo mode
- RESTful API architecture
- Responsive frontend UI
- Category count aggregation
- Health check endpoint
- Handles concurrent inserts safely
- Optimized database indexing

---

# 🛠 Tech Stack

## Backend

- Node.js
- Express.js
- PostgreSQL
- Neon Database
- SQLite
- dotenv
- cors

## Frontend

- HTML5
- CSS3
- Vanilla JavaScript

## Database

### Neon PostgreSQL

Primary production database:

- Serverless PostgreSQL
- Automatic scaling
- Branching support
- Connection pooling
- PostgreSQL compatibility

### SQLite

Used for local demo/testing mode.

---

# 🏗 Architecture

```text
Frontend (HTML/CSS/JS)
        │
        ▼
Express REST API
        │
        ▼
Neon PostgreSQL
        │
        ▼
Composite Indexes
        │
        ▼
Cursor-Based Pagination
```

---

# 📂 Project Structure

```text
product-browser-package/
│
├── db/
│   ├── schema.sql
│   └── schema.sqlite.sql
│
├── scripts/
│   ├── seed.js
│   └── seed.sqlite.js
│
├── server/
│   ├── index.js
│   ├── index.sqlite.js
│   ├── db.js
│   └── cursor.js
│
├── ui/
│   └── index.html
│
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

---

# 🗄 Database Schema

```sql
CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price_cents BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
```

---

# ⚡ Database Indexing

### Primary Pagination Index

```sql
CREATE INDEX idx_products_created_id
ON products (created_at DESC, id DESC);
```

### Category Filter Index

```sql
CREATE INDEX idx_products_category_created_id
ON products (category, created_at DESC, id DESC);
```

These indexes allow PostgreSQL to efficiently retrieve records without scanning the entire table.

---

# 🚀 Installation

## 1. Clone Repository

```bash
git clone https://github.com/Karan1845-coder/product-browser.git
cd product-browser
```

## 2. Install Dependencies

```bash
npm install
```

---

# 🔧 Environment Variables

Create a `.env` file:

```env
DATABASE_URL=postgresql://username:password@ep-xxxx.us-east-1.aws.neon.tech/product_browser?sslmode=require
PORT=3001
```

---

# 🟢 Running with Neon PostgreSQL

### Create Database Schema

```bash
psql -f db/schema.sql
```

### Seed Database

```bash
npm run seed
```

This generates and inserts approximately 200,000 product records.

### Start Server

```bash
npm start
```

Server starts on:

```text
http://localhost:3001
```

---

# 🟡 Running with SQLite Demo

### Seed SQLite Database

```bash
npm run demo:seed
```

### Start Demo Server

```bash
npm run demo
```

---

# 📡 API Endpoints

## Get Products

```http
GET /api/products
```

### Query Parameters

| Parameter | Description |
|------------|-------------|
| limit | Number of products |
| cursor | Cursor token |
| category | Category filter |

### Example

```http
GET /api/products?limit=20
```

### Response

```json
{
  "data": [],
  "next_cursor": "eyJjcmVhdGVkX2F0Ijoi...",
  "has_more": true
}
```

---

## Get Categories

```http
GET /api/categories
```

### Response

```json
{
  "data": [
    {
      "category": "Electronics",
      "count": 40000
    }
  ]
}
```

---

## Health Check

```http
GET /api/health
```

### Response

```json
{
  "ok": true
}
```

---

## Demo Insert Endpoint

(SQLite Demo Mode)

```http
POST /api/demo/insert-batch
```

Used to simulate concurrent writes.

### Request

```json
{
  "count": 50
}
```

### Response

```json
{
  "inserted": 50
}
```

---

# 🔄 Cursor Pagination Flow

## First Request

```sql
SELECT *
FROM products
ORDER BY created_at DESC, id DESC
LIMIT 21;
```

---

## Subsequent Requests

```sql
SELECT *
FROM products
WHERE (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC
LIMIT 21;
```

The extra record is used to determine whether another page exists.

---

# 📈 Performance Comparison

| Method | Complexity |
|----------|----------|
| OFFSET Pagination | O(offset) |
| Cursor Pagination | O(page size) |

### Example

| Page Number | OFFSET Pagination | Cursor Pagination |
|------------|------------------|------------------|
| Page 1 | Fast | Fast |
| Page 500 | Slower | Fast |
| Page 5000 | Much Slower | Fast |
| Page 10000 | Very Slow | Fast |

---

# 🎯 Key Engineering Decisions

## Why Neon PostgreSQL?

Neon provides:

- Serverless PostgreSQL
- Automatic scaling
- Branching support
- Connection pooling
- Zero infrastructure management
- Full PostgreSQL compatibility

This makes it ideal for modern web applications.

---

## Why Cursor-Based Pagination?

Traditional pagination:

```sql
LIMIT 20 OFFSET 100000;
```

requires scanning and skipping thousands of rows.

Cursor pagination:

```sql
WHERE (created_at, id) < (?, ?)
```

allows PostgreSQL to use indexes directly and maintain near-constant query performance.

---

## Why Composite Indexes?

Products are sorted using:

```sql
(created_at DESC, id DESC)
```

Therefore indexes are created in the same order to maximize query efficiency.

---

# 🎓 What I Learned

Through this project, I gained practical experience with:

- PostgreSQL Query Optimization
- Neon Database
- Cursor-Based Pagination
- Database Indexing
- Express.js API Design
- REST Architecture
- Handling Large Datasets
- Performance Engineering
- SQL Query Planning
- Concurrent Data Access

---

# 🔮 Future Improvements

- JWT Authentication
- Infinite Scrolling UI
- Product Search
- Full-text Search
- Redis Caching
- Docker Support
- Cloud Deployment
- GraphQL API
- Admin Dashboard

---

# 👨‍💻 Author

**Karan**

Full Stack Developer | MERN Stack Developer | Problem Solver

### Skills

- JavaScript
- Node.js
- Express.js
- React.js
- MongoDB
- PostgreSQL
- Neon Database
- Data Structures & Algorithms

GitHub:

https://github.com/Karan1845-coder

---

# ⭐ Star This Repository

If you found this project helpful, please consider giving it a star. It helps others discover the project and motivates further improvements.

⭐ Happy Coding!
