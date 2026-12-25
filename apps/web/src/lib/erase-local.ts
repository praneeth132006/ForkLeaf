/**
 * Removes everything ForkLeaf keeps in this browser, then starts again.
 *
 * Notes, pictures, the bin, settings, card schedules and the names of notes
 * read lately. What is on GitHub is not touched, and neither is the sign-in
 * cookie, which only the server can clear.
 */
// A full load on purpose: what this page still holds in memory has to go too.
// eslint-disable-next-line @next/next/no-location-assign-relative-destination
export async function eraseLocalData(reload = () => location.assign("/editor")): Promise<void> {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // Storage is blocked, so nothing was kept there.
  }

  await Promise.allSettled([
    databases().then((names) => Promise.all(names.map(drop))),
    typeof caches === "undefined"
      ? null
      : caches.keys().then((names) => Promise.all(names.map((name) => caches.delete(name)))),
  ]);
  reload();
}

async function databases(): Promise<string[]> {
  const names = new Set(["forkleaf", "forkleaf-versions"]);
  try {
    for (const { name } of await indexedDB.databases()) if (name) names.add(name);
  } catch {
    // Not every browser lists them. The one that holds notes is known.
  }
  return [...names];
}

/** Resolves when it is gone, or when waiting longer would not help. */
function drop(name: string): Promise<void> {
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(name);
    const done = () => resolve();
    request.onsuccess = done;
    request.onerror = done;
    // Another tab holds it. The deletion stays queued and runs when that tab
    // lets go, so this only stops the wait from being endless.
    request.onblocked = () => setTimeout(done, 1500);
  });
}
