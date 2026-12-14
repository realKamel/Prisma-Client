/**
 * One cursor page, shared by every timestamp-cursor list endpoint
 * (mirrors the backend `CursorPagedList<T, TCursor>` response).
 */
export interface CursorPage<T, TCursor = string> {
  items: T[];
  nextCursor: TCursor | null;
  hasMore: boolean;
}
