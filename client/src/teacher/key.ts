import { useMemo } from "react";
import { useLocation } from "react-router-dom";

/**
 * The teacher key lives in the URL fragment (`#key=...`), never the query string. Browsers do not
 * send the fragment to the server, so the key stays out of request logs and Referer headers,
 * while a bookmarked dashboard link still works.
 *
 * Older `?key=` links still open: the key is read and the URL is rewritten in place to `#key=`.
 */
export function readTeacherKeyFromUrl(search: string, hash: string): string | null {
  const fromHash = new URLSearchParams(hash.replace(/^#/, "")).get("key")?.trim();
  if (fromHash) return fromHash;
  const query = new URLSearchParams(search);
  const fromQuery = (query.get("key") ?? query.get("teacherKey"))?.trim();
  return fromQuery || null;
}

export function teacherKeyHash(teacherKey: string): string {
  return `#key=${encodeURIComponent(teacherKey)}`;
}

export function useTeacherKey(): string | null {
  const { search, hash, pathname } = useLocation();
  const key = useMemo(() => readTeacherKeyFromUrl(search, hash), [search, hash]);

  const query = new URLSearchParams(search);
  if (key && (query.has("key") || query.has("teacherKey"))) {
    query.delete("key");
    query.delete("teacherKey");
    const rest = query.toString();
    // replaceState (not the router) so this does not trigger a re-render loop or a history entry.
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${rest ? `?${rest}` : ""}${teacherKeyHash(key)}`,
    );
  }
  return key;
}
