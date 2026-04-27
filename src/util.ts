export function uuid(): string {
  return "p_" + Math.random().toString(36).slice(2);
}

export function splitFirst(h: string, needle: string): [string, string] {
  const i = h.indexOf(needle);
  if (i === -1) return [h, ""];
  return [h.slice(0, i), h.slice(i + needle.length)];
}

export function splitLast(h: string, needle: string): [string, string] {
  const i = h.lastIndexOf(needle);
  if (i === -1) return [h, ""];
  return [h.slice(0, i), h.slice(i + needle.length)];
}
