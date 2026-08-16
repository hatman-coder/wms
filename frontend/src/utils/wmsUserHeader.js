/**
 * `wms-user` is sent as an HTTP header on API calls. Large fields (notably
 * base64 avatar) exceed Node's max header size and trigger HTTP 431.
 * The server only needs identity fields like outlet / role — not avatar.
 */

export function wmsUserHeaderString() {
  const raw = typeof localStorage === "undefined" ? null : localStorage.getItem("wms-user");
  if (!raw) return "{}";
  try {
    const u = JSON.parse(raw);
    if (!u || typeof u !== "object") return "{}";
    const { avatar: _a, password: _p, ...slim } = u;
    return JSON.stringify(slim);
  } catch {
    return "{}";
  }
}

/** For axios/fetch: `{ headers: { ...wmsUserHeaders() } }` */
export function wmsUserHeaders() {
  return { "wms-user": wmsUserHeaderString() };
}
