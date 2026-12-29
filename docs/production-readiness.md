# Product release checklist

This repository contains an evolving personal workspace, not a finished commercial service. Complete and record the following before taking payment or inviting customers.

## Identity, rights, and terms

- [ ] Confirm the publisher owns or has permission to use every source file, name, graphic, font, and other asset.
- [ ] Audit direct and transitive dependency licenses. Keep a license notice inventory for shipped dependencies.
- [ ] Decide whether the source remains public, which license (if any) applies to the app, and whether commercial use is offered under separate terms. There is currently no root app `LICENSE` file; do not infer permission from repository visibility.
- [ ] Replace the publisher/contact placeholders in `privacy.html` and `terms.html`; obtain jurisdiction-specific review.
- [ ] Set prices, cancellation/refund rules, support expectations, service availability, governing law, and consumer notices if the product is paid.

## Privacy and security

- [ ] Apply all Supabase migrations, verify RLS with unauthenticated and second-user requests, and test the self-service deletion RPC with a disposable account.
- [ ] Configure deployed-origin Auth redirects and test account confirmation, sign-in, password recovery, sign-out, and deletion on desktop and mobile.
- [ ] Decide retention, backup, and deletion timeframes with Supabase and hosting providers. Explain provider processing and any required transfer/rights details in the privacy notice.
- [ ] Keep service-role secrets server-side only. Review browser bundles, Actions logs, repository history, and local configuration before release.
- [ ] Decide whether the product’s threat model requires app-layer encryption. Current cloud data is not end-to-end encrypted.
- [ ] Establish a monitored private security contact and use `SECURITY.md` as the incident runbook.

## Reliability and operations

- [ ] Run the verification matrix in the project issue/release plan using disposable accounts and no production user data: persistence, backup/restore, auth recovery, multi-device sync, offline edits, conflict handling, RLS isolation, account deletion, responsive layout, and production deployment.
- [ ] Verify a complete restore from the backup process and record the recovery steps and responsible person.
- [ ] Add provider usage alerts, cost limits where available, uptime/error monitoring, support intake, and an incident owner.
- [ ] Test the actual Pages deployment and Supabase Auth callback before publishing the URL to customers.
- [ ] Decide whether the app needs a custom domain, terms acceptance, support/help page, accessibility review, and a sustainable release/update process.

## Current implementation limits

- Password reset is delivered by Supabase email and only works when the deployed URL is on the Supabase Auth redirect allowlist.
- Account deletion removes the authenticated Supabase user and cascaded cloud workspace; it intentionally cannot erase IndexedDB data or exported files on the user’s devices.
- No app-layer encryption, cross-device sync for journals/check-ins, background push delivery, photo storage, recurring transaction engine, or service-level guarantee is provided by the current build.
- The static GitHub Pages site has no server-side enforcement layer. Database policies and the Supabase project’s configuration are critical to access control.
- Legal drafts are implementation starting points, not legal advice or a claim of compliance.
