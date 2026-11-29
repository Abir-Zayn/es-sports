import { fetchWithTimeout } from '../fetch-with-timeout';
import { gql, GraphQLRequestError, nodesOf, parseJsonColumn } from '../graphql';
import { supabase } from '../supabase';

jest.mock('../env', () => ({ env: { EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', EXPO_PUBLIC_SUPABASE_KEY: 'sb_publishable_k' } }));
jest.mock('../fetch-with-timeout', () => ({ fetchWithTimeout: jest.fn() }));
jest.mock('../supabase', () => ({ supabase: { auth: { getSession: jest.fn() } } }));

const send = jest.mocked(fetchWithTimeout);
const session = jest.mocked(supabase.auth.getSession) as unknown as jest.Mock;
const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body }) as Response;

beforeEach(() => {
  send.mockReset();
  session.mockResolvedValue({ data: { session: { access_token: 'jwt' } } });
});

describe('gql', () => {
  it('posts to /graphql/v1 as the signed-in user and returns data', async () => {
    send.mockResolvedValue(reply(200, { data: { ok: 1 } }));
    await expect(gql('{ ok }', { a: 1 })).resolves.toEqual({ ok: 1 });
    const [url, init] = send.mock.calls[0];
    expect(url).toBe('https://x.supabase.co/graphql/v1');
    expect(init?.headers).toMatchObject({ apikey: 'sb_publishable_k', Authorization: 'Bearer jwt' });
    expect(JSON.parse(String(init?.body))).toEqual({ query: '{ ok }', variables: { a: 1 } });
  });

  it('sends no bearer token when signed out', async () => {
    session.mockResolvedValue({ data: { session: null } });
    send.mockResolvedValue(reply(200, { data: {} }));
    await gql('{ ok }');
    expect(send.mock.calls[0][1]?.headers).not.toHaveProperty('Authorization');
  });

  it('throws the first GraphQL error, and HTTP failures without one', async () => {
    send.mockResolvedValueOnce(reply(200, { data: null, errors: [{ message: 'Not signed in' }] }));
    await expect(gql('mutation { x }')).rejects.toThrow(new GraphQLRequestError('Not signed in'));
    send.mockResolvedValueOnce(reply(401, { message: 'Invalid API key' }));
    await expect(gql('{ x }')).rejects.toThrow('Invalid API key');
  });
});

describe('collection helpers', () => {
  it('flattens edges and parses JSON columns', () => {
    expect(nodesOf({ edges: [{ node: 1 }, { node: 2 }] })).toEqual([1, 2]);
    expect(nodesOf(null)).toEqual([]);
    expect(parseJsonColumn('{"a":1}', {})).toEqual({ a: 1 });
    expect(parseJsonColumn('not json', {})).toEqual({});
    expect(parseJsonColumn({ a: 2 }, {})).toEqual({ a: 2 });
  });
});
