import { MetaApiError } from "./types";

interface MetaErrorBody {
  error?: {
    message?: string;
    code?: number;
    fbtrace_id?: string;
  };
}

export async function parseGraphResponse<T>(
  response: Response
): Promise<T> {
  const rawBody = await response.text();

  let body: unknown = null;

  if (rawBody.trim()) {
    try {
      body = JSON.parse(rawBody);
    } catch {
      throw new MetaApiError(
        response.ok
          ? "Meta returned an invalid response."
          : "Meta API request failed with an unreadable error response.",
        response.status
      );
    }
  }

  if (!response.ok) {
    const errorBody = body as MetaErrorBody | null;
    const providerError = errorBody?.error;

    throw new MetaApiError(
      providerError?.message ?? "Meta API request failed.",
      response.status,
      providerError?.code,
      providerError?.fbtrace_id
    );
  }

  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new MetaApiError(
      "Meta returned an empty or invalid successful response.",
      response.status
    );
  }

  return body as T;
}
