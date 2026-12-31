function payload(token: string | null): { userId?: unknown; guest?: unknown } {
  try {
    return JSON.parse(atob(token!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) ?? {};
  } catch {
    return {};
  }
}

export function userIdFromToken(token: string | null): string | null {
  const { userId } = payload(token);
  return typeof userId === "string" ? userId : null;
}

/** Whether a login belongs to a temporary demo guest. */
export const isGuestToken = (token: string | null) => payload(token).guest === true;
