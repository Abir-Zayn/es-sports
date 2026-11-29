-- GraphQL API at /graphql/v1 (pg_graphql). Tables, RLS policies and functions are unchanged:
-- every GraphQL call runs as the caller's role, so the same RLS applies as for PostgREST.
-- max_rows raises the default 30-row page cap so lists match what the app already loads.
-- Introspection is off explicitly (older pg_graphql versions default it on): the app ships its own queries and does not need the schema served to anyone.
create extension if not exists pg_graphql;
comment on schema public is e'@graphql({"max_rows": 200, "introspection": false})';
