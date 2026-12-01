-- Synthetic seed data for local PostgreSQL verification (non-production)
-- Password hashes should be generated via src/utils/crypto.js (scrypt) before inserting real local users.

INSERT INTO roles (id, name, permissions)
VALUES
  ('00000000-0000-4000-8000-000000000001', 'admin', ARRAY['resources:read', 'resources:write']),
  ('00000000-0000-4000-8000-000000000002', 'editor', ARRAY['resources:read', 'resources:write']),
  ('00000000-0000-4000-8000-000000000003', 'viewer', ARRAY['resources:read'])
ON CONFLICT (name) DO NOTHING;
