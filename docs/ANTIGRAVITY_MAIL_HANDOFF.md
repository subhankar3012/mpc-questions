# Antigravity handoff | Portfolio mail and MPC access

## Release status

Local implementation and offline tests only. The owner assigned hosted testing and deployment to Antigravity. No new mail was sent. A previous Gmail preview was manual and proves nothing about this relay. The separate empty Apps Script project from the earlier attempt is unnecessary. Do not deploy that project or send a manual Gmail preview.

Use the existing **Portfolio Notifications** owner project. Preserve Portfolio login, D1, session cookies, reset tokens, settings, uptime triggers, secrets, owner and deployment URL. MPC continues using Supabase Auth, RLS and existing TOTP factors. Supabase sends MPC recovery links. The shared script sends the owner a separate security notification, never the login password, OTP or recovery token. Portfolio and MPC have independent signing keys.

## Prepare the merge offline

1. From the MPC repository run `node scripts/build-portfolio-relay.mjs`. The reference is the sibling Desktop/Projects/Portfolio/apps-script directory. Output is ignored under `scratch/portfolio-mpc-relay`. The builder changes neither repository source in Portfolio nor the hosted project.
2. Review the current hosted source against the Portfolio checkout. Save its version and deployment ID privately. The generated Code.gs only adds the MPC dispatch at the beginning of the existing doPost. If the deployed source differs, merge just that branch into the current source. Add generated MPC.gs as a second file. Leave the existing manifest and triggers intact. Never paste the standalone cloudflare-worker/mpc-mail-relay.gs beside Code.gs as it also declares doPost. Keep this integration in the Portfolio deployment source for future releases.
3. Run `node --test scripts/test-portfolio-relay.mjs scripts/test-admin-access.mjs`. The tests execute both handlers with synthetic owner addresses and simulated MailApp, Auth, queue, KV and Google responses. No credentials or remote calls are required. Test the integrated source on a staging copy before updating the shared deployment.

## Hosted rollout for Antigravity

- Review [the access preflight](PHASE_3_ACCESS.md). Check the actual database ledger before touching SQL. The new prerequisite is [20270102000300_admin_updates.sql](../supabase/migrations/20270102000300_admin_updates.sql) after the existing schema prerequisites. Do not replay earlier migrations. Check extension schema, policy coverage, service grants, Realtime publication and MFA access on isolated staging before rollout. Keep a verified spare authenticator. Review privileged RPCs separately.
- Keep existing OWNER_EMAIL as the only recipient. Verify it matches the intended MPC admin. Add a fresh private MPC_RELAY_SECRET of at least 32 random bytes to Script Properties and the MPC Worker. Never reuse APPS_SCRIPT_SECRET. Update the existing web app deployment to a reviewed version using its existing execution identity, permissions and URL. Verify Portfolio's own no-mail relay check still passes. Shared projects consume the same Google quota and lock.
- Configure the MPC Worker with the private /exec URL as MPC_RELAY_URL, MPC_ADMIN_EMAILS, matching real Turnstile keys for the exact allowed origin, RATE_LIMIT_KV and Supabase bindings. Verify the Auth redirect allowlist for /admin/reset-password and real recovery timestamps, AMR and AAL claims. The local dummy pair cannot sign into hosted Auth. Vite skips delivery writes. Deploy the Worker before the new client. Never deploy the offline dist.
- Start with MPC_MAIL_ENABLED, MPC_DAILY_ENABLED and MPC_OPERATIONS_ENABLED off. Inspect queued rows. Set MPC_MAIL_START_AT to the intended UTC activation timestamp in ISO format to exclude older deliveries from immediate and scheduled sends. Retain skipped rows for review. Monitor source timestamps too, since a newly recorded job failure may be up to one hour old.
- For the operator commands below supply MPC_RELAY_URL, MPC_RELAY_SECRET and expected MPC_OWNER_EMAIL via a private process environment. The operator never needs Portfolio credentials. Disable command tracing. The check verifies a signed recipient proof and available quota. It sends no email.

```sh
node scripts/check-mpc-relay.mjs --check
```

Only once approved for a real backend test, run the following with one stable test identifier. It checks first and then uses the same signed Worker transport. It does not exercise the deployed queue.

```sh
node scripts/check-mpc-relay.mjs --send-test mpc-first-qa-01
```

- Confirm one [TEST] mail in the intended inbox. Reuse that ID for an uncertain retry within seven days. The relay cannot guarantee exactly-once delivery if Google accepts mail and the subsequent receipt write fails.
- Enable MPC_MAIL_ENABLED=true only after the checks. On a disposable staging admin verify a failed challenge, a wrong password, TOTP failure, known and new browser, password recovery, session revocation and logout. Confirm one alert per confirmed session, queue state, timestamps and inbox. Never lock the real owner out. Failure thresholds 1, 3 and 5 are per address and account in a fixed 15-minute window. Challenge failures group per account and window. Direct provider calls and requests that never reach the Worker are outside this coverage. KV counters are best effort across regions.
- Check the five-minute scheduled trigger, then enable MPC_DAILY_ENABLED and MPC_OPERATIONS_ENABLED individually. Confirm the 21:00 IST cutoff, delayed execution, one daily key, CSV and reconnect. Operations sample up to 25 records per source per run. Monitor failures, retries and backlog. A full Google quota affects both projects. Check Worker logs independently if the database or relay is unavailable. Do not treat a successful HTTP response as inbox proof.

## Rollback

Disable the three MPC flags and stop the new immediate dispatch before reverting the shared deployment. Restore the saved Portfolio Apps Script version on the same deployment and recheck its original owner proof and triggers. Retain the MPC delivery rows and scan history. Preserve TOTP and storage protections. Use a compatible secured Worker and UI pair. Follow the SQL rollback notes in PHASE_3_ACCESS.md. Never switch to a password-only client, drop history or restore older destructive scan cleanup.

## Local evidence

39 Node tests passed with the S01 inventory, including seven shared relay integration tests. Sixteen email formats rendered. The isolated PostgreSQL and Miniflare rehearsal passed including repeat migration, RLS checks and scan rollback. TypeScript, offline build, 422-page parity, seven auth scenarios, desktop and phone recovery, 34 route variants and simulated Realtime reconnect passed. Hosted delivery, concurrent real Google quota, real device revocation, hosted Auth and actual WebSocket transport remain staging checks.
