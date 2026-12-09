export async function postJson<T>(
  endpoint: string,
  body: unknown,
  retries = 1,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch (networkErr) {
      lastError = new Error(
        networkErr instanceof Error
          ? `Network error contacting ${endpoint}: ${networkErr.message}`
          : `Network error contacting ${endpoint}.`,
      );
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      throw lastError;
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const rawText = await response.text();
    const trimmed = rawText.trimStart();

    if (
      trimmed.startsWith('<') ||
      contentType.includes('text/html') ||
      contentType.includes('application/xhtml')
    ) {
      const htmlErr = new Error(
        `API endpoint ${endpoint} returned an HTML page (HTTP ${response.status}) instead of JSON. Please ensure the backend API server is running and try again.`,
      );
      lastError = htmlErr;
      if ((response.status === 502 || response.status === 503 || response.status === 504) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 1100));
        continue;
      }
      throw htmlErr;
    }

    let parsed: Record<string, unknown> = {};
    if (trimmed.length > 0) {
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        throw new Error(
          `API endpoint ${endpoint} returned malformed JSON (HTTP ${response.status}).`,
        );
      }
    }

    if (!response.ok) {
      const serverMsg =
        typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error
          : `Request to ${endpoint} failed with HTTP ${response.status}.`;
      const apiErr = new Error(serverMsg);
      lastError = apiErr;
      if ((response.status === 502 || response.status === 503 || response.status === 504) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 1100));
        continue;
      }
      throw apiErr;
    }

    return parsed as T;
  }

  throw lastError || new Error(`Request to ${endpoint} failed.`);
}
