const versions = new Map();

export function getDataVersion(userId) {
  const key = String(userId || "anon");
  return versions.get(key) || 1;
}

export function bumpDataVersion(userId) {
  const key = String(userId || "anon");
  versions.set(key, (versions.get(key) || 1) + 1);
}
