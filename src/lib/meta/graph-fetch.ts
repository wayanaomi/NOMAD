import { MetaApiError } from "./types";

export async function parseGraphResponse<T>(response: Response): Promise<T> {
  const body = await response.json();
  if (!response.ok) {
    const err = body?.error;
    throw new MetaApiError(
      err?.message ?? "Meta API request failed.",
      response.status,
      err?.code,
      err?.fbtrace_id
    );
  }
  return body as T;
}
