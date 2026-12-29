# Security and incident handling

## Current security boundaries

- Supabase Auth provides account sessions. The browser persists its session in browser storage.
- Supabase Row Level Security scopes workspace rows to `auth.uid()`; the compare-and-swap RPC requires authentication.
- Journal and check-in collections are kept in IndexedDB and excluded by both the client sync mapper and the database constraint.
- TLS protects traffic in transit. Synced workspace JSON is not end-to-end encrypted and is readable to Supabase project/database administrators.
- Browser IndexedDB and exported JSON files are not encrypted by this app. Anyone with access to the browser profile or a backup file may be able to read them.
- Never put a Supabase service-role key in this repository, frontend bundle, GitHub Actions variables, or browser storage.

## Reporting a security issue

Until the publisher adds a monitored security contact, do not put sensitive vulnerability details in a public issue. The publisher must add a private reporting address or intake process before inviting external customers.

## Incident response runbook

1. Record the report time, affected deployment, suspected data, and reporter contact in a restricted incident record. Do not copy private workspace contents into public issues or chat.
2. Triage whether credentials, account access, cloud rows, local devices, or backups may be affected. Preserve relevant provider logs and timestamps.
3. Contain the issue: disable a vulnerable deployment or integration, rotate exposed credentials, revoke affected sessions where supported, and restrict affected accounts or project access.
4. Assess scope with Supabase/GitHub audit information and a minimal data query. Do not dump full user payloads for routine debugging.
5. Restore from a known-good source only after confirming which data is authoritative. Avoid overwriting device-local data during cloud recovery.
6. Notify affected users and authorities when required by the applicable law and contract. The publisher must set jurisdiction-specific deadlines and contact paths before launch.
7. Document cause, impact, actions, and follow-up owners; fix the root cause and verify the fix before reopening the affected feature.

## Release checks

Before a public or paid launch, verify RLS and account deletion with independent accounts, test recovery email links on the deployed origin, audit dependency licenses, review the privacy/terms drafts, and establish monitoring, support, and backup restoration procedures.
