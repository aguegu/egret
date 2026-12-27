// The places visited in each city, kept in the browser.
const key = (slug) => `egret:${slug}`;

export function visitedIn(slug) {
  try {
    const names = JSON.parse(localStorage.getItem(key(slug)));
    return Array.isArray(names) ? names : [];
  } catch {
    return []; // storage blocked, or not ours
  }
}

// true the first time
export function visit(slug, name) {
  const names = visitedIn(slug);
  if (names.includes(name)) return false;
  try {
    localStorage.setItem(key(slug), JSON.stringify([...names, name]));
  } catch {
    // storage blocked: it lasts this flight
  }
  return true;
}
