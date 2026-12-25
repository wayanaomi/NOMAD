import { META_MARKETING_BASE_URL } from "./types";
import { parseGraphResponse } from "./graph-fetch";
import { createMetaAppSecretProof } from "./security";

type MetaSearchResult = {
  key?: string;
  id?: string;
  name?: string;
  type?: string;
  country_code?: string;
  country_name?: string;
  region?: string;
};

type SearchType = "adgeolocation" | "adinterest" | "adTargetingCategory";

function normalize(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase();
}

async function searchMeta(
  accessToken: string,
  type: SearchType,
  query: string,
  extra: Record<string, string> = {}
): Promise<MetaSearchResult[]> {
  const url = new URL(`${META_MARKETING_BASE_URL}/search`);
  url.searchParams.set("type", type);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "100");
  if (type === "adgeolocation") {
    url.searchParams.set("location_types", JSON.stringify(["country", "region", "city"]));
  }
  for (const [key, value] of Object.entries(extra)) url.searchParams.set(key, value);
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("appsecret_proof", createMetaAppSecretProof(accessToken));
  const response = await fetch(url.toString(), { method: "GET", cache: "no-store" });
  const result = await parseGraphResponse<{ data?: MetaSearchResult[] }>(response);
  return result.data ?? [];
}

function uniqueExactMatch(results: MetaSearchResult[], label: string, kind: string): MetaSearchResult {
  const exact = results.filter((item) => item.name && normalize(item.name) === normalize(label) && (item.key || item.id));
  if (exact.length === 0) throw new Error(`Meta could not find an exact ${kind} match for "${label}". Edit the audience recommendation and try again.`);
  if (exact.length > 1) {
    const candidates = exact.map((item) => `${item.name} (${item.region ?? item.country_name ?? item.type ?? "Meta result"})`).join(", ");
    throw new Error(`The ${kind} "${label}" has multiple exact Meta matches (${candidates}). Specify a more precise audience location or interest.`);
  }
  return exact[0];
}

export interface MetaAudienceLabels {
  locations: string[];
  ageMin?: number;
  ageMax?: number;
  interests?: string[];
  behaviors?: string[];
  exclusions?: string[];
}

/**
 * Resolve AI labels against live Meta targeting search. Never guesses IDs:
 * ambiguous or unavailable matches fail before any campaign resources are created.
 */
export async function resolveMetaAudienceTargeting(
  accessToken: string,
  audience: MetaAudienceLabels
): Promise<Record<string, unknown>> {
  if (!Array.isArray(audience.locations) || audience.locations.length === 0) {
    throw new Error("At least one audience location is required.");
  }

  const countries: string[] = [];
  const regions: Array<{ key: string }> = [];
  const cities: Array<{ key: string; radius: number; distance_unit: "kilometer" }> = [];

  for (const label of audience.locations) {
    const results = await searchMeta(accessToken, "adgeolocation", label);
    const exact = results.filter((item) => item.name && normalize(item.name) === normalize(label) && (item.key || item.id));
    if (exact.length === 0) throw new Error(`Meta could not find the audience location "${label}". Please use a more specific location.`);
    if (exact.length > 1) {
      const city = exact.filter((item) => item.type === "city");
      const region = exact.filter((item) => item.type === "region");
      const country = exact.filter((item) => item.type === "country");
      const preferred = country.length === 1 ? country : region.length === 1 ? region : city.length === 1 ? city : [];
      if (preferred.length !== 1) throw new Error(`The location "${label}" is ambiguous in Meta. Specify its city, state/region or country.`);
      exact.splice(0, exact.length, preferred[0]);
    }
    const match = exact[0];
    const key = String(match.key ?? match.id);
    if (match.type === "country") {
      const countryCode = match.country_code?.toUpperCase();
      if (!countryCode || !/^[A-Z]{2}$/.test(countryCode)) throw new Error(`Meta did not return a valid country code for "${label}".`);
      countries.push(countryCode);
    } else if (match.type === "region") {
      regions.push({ key });
    } else if (match.type === "city") {
      cities.push({ key, radius: 25, distance_unit: "kilometer" });
    } else {
      throw new Error(`Meta returned an unsupported location type for "${label}".`);
    }
  }

  const targeting: Record<string, unknown> = {
    geo_locations: {
      ...(countries.length ? { countries: [...new Set(countries)] } : {}),
      ...(regions.length ? { regions } : {}),
      ...(cities.length ? { cities } : {}),
    },
  };

  if (audience.ageMin !== undefined || audience.ageMax !== undefined) {
    const min = audience.ageMin ?? 18;
    const max = audience.ageMax ?? 65;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 18 || max > 65 || min > max) {
      throw new Error("The recommended age range is invalid for Meta targeting.");
    }
    targeting.age_min = min;
    targeting.age_max = max;
  }

  const interests = audience.interests ?? [];
  if (interests.length) {
    const resolved = [];
    for (const label of interests) {
      const match = uniqueExactMatch(await searchMeta(accessToken, "adinterest", label), label, "interest");
      resolved.push({ id: String(match.id ?? match.key), name: match.name! });
    }
    targeting.flexible_spec = [{ interests: resolved }];
  }

  const behaviors = audience.behaviors ?? [];
  if (behaviors.length) {
    const resolved = [];
    for (const label of behaviors) {
      const results = await searchMeta(accessToken, "adTargetingCategory", label, { class: "behaviors" });
      const match = uniqueExactMatch(results, label, "behavior");
      resolved.push({ id: String(match.id ?? match.key), name: match.name! });
    }
    targeting.flexible_spec = [
      ...((targeting.flexible_spec as Array<Record<string, unknown>> | undefined) ?? []),
      { behaviors: resolved },
    ];
  }

  if ((audience.exclusions ?? []).length) {
    const excluded = [];
    for (const label of audience.exclusions ?? []) {
      const match = uniqueExactMatch(await searchMeta(accessToken, "adinterest", label), label, "excluded interest");
      excluded.push({ id: String(match.id ?? match.key), name: match.name! });
    }
    targeting.exclusions = { flexible_spec: [{ interests: excluded }] };
  }

  return targeting;
}
