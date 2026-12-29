const CHECK_URL = 'https://clients3.google.com/generate_204';
const TIMEOUT_MS = 4000;

/**
 * Checks real internet reachability without extra native dependencies (0 KB APK bloat).
 * Returns true on HTTP 200-299/204, false on timeout or network failure.
 */
export async function checkInternetConnection(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MS);

  try {
    const response = await fetch(`${CHECK_URL}?t=${Date.now()}`, {
      method: 'GET',
      headers: { 'Cache-Control': 'no-cache' },
      signal: controller.signal,
    });
    return response.status >= 200 && response.status < 400;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
