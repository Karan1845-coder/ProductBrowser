

export function encodeCursor(row) {
  const payload = JSON.stringify({
    created_at: row.created_at, // ISO string from pg
    id: row.id,
  });
  return Buffer.from(payload, "utf8").toString("base64url");
}

export function decodeCursor(cursor) {
  if (!cursor) return null;
  try {
    const json = Buffer.from(cursor, "base64url").toString("utf8");
    const data = JSON.parse(json);
    if (!data.created_at || typeof data.id !== "number") return null;
    return data;
  } catch {
    return null; // malformed cursor -> caller treats it like "no cursor"
  }
}
