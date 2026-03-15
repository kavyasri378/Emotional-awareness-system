export function generateRoomCode() {
  return `class-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeRoomCode(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
}

export function buildTeacherRoute(room: string, name: string, title: string) {
  const params = new URLSearchParams({
    room,
    name,
    title,
  });
  return `/teacher?${params.toString()}`;
}
