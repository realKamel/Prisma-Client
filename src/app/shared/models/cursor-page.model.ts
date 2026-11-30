/**
 * One cursor page, shared by every timestamp-cursor list endpoint
 * (mirrors the backend `CursorPagedList<T, TCursor>` response).
 */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}
