export const normalizeServiceAreaText = (value: string): string =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

export const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
