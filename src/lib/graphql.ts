import { env } from './env';
import { fetchWithTimeout } from './fetch-with-timeout';
import { supabase } from './supabase';

const ENDPOINT = `${env.EXPO_PUBLIC_SUPABASE_URL}/graphql/v1`;

/** A failed GraphQL call. `message` is the first server error, so screens can show it like a Supabase error. */
export class GraphQLRequestError extends Error {
  constructor(message: string, readonly errors: { message: string }[] = []) {
    super(message);
    this.name = 'GraphQLRequestError';
  }
}

/**
 * Runs a query or mutation on pg_graphql as the signed-in user (signed-out calls run as anon),
 * so the same RLS policies apply as for the REST client.
 */
export async function gql<T>(document: string, variables?: Record<string, unknown>): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const response = await fetchWithTimeout(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.EXPO_PUBLIC_SUPABASE_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query: document, variables }),
  });
  const body = (await response.json().catch(() => null)) as { data?: T | null; errors?: { message: string }[]; message?: string } | null;
  if (body?.errors?.length) throw new GraphQLRequestError(body.errors[0].message, body.errors);
  if (!response.ok || !body?.data) throw new GraphQLRequestError(body?.message ?? `GraphQL request failed (${response.status})`);
  return body.data;
}

/** The rows of a pg_graphql collection (`{ edges: [{ node }] }`). */
export const nodesOf = <T>(collection: { edges: { node: T }[] } | null | undefined): T[] =>
  collection?.edges.map((edge) => edge.node) ?? [];

/** pg_graphql sends JSON columns as a JSON string; this turns one back into a value. */
export function parseJsonColumn<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return (value ?? fallback) as T;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
