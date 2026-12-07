## C62 — Dual Email Verification (Magic Link + 6-Digit OTP)

### Date

2026-08-24

### Incident

- Verification email contained only a magic-link CTA. Users on mobile devices without a desktop browser (or with restricted email clients) had no path to finish activation.

### Root Cause

The magic-link surface is single-channel: `users/{uid}` is mutated only via `verifyUserEmailToken({ token })` and the `/verify-email?token=…&uid=…` route. There was no fallback for users whose email client cannot follow the redirect.

### The Law

- An email-verification flow MUST offer at least TWO independent redemption channels (magic link + OTP) so a single-client failure cannot lock a user out.
- OTP MUST be CSPRNG-minted (`crypto.randomInt`), salted with `uid`, and stored ONLY as a SHA-256 hash with an absolute `expiresAtMs`. The raw code is rendered into the email body once and never persisted.
- OTP redemption MUST enforce a per-user rate limit (5 attempts) and a per-code single-use flip via `FieldValue.delete()` on the stored hash + expiry + attempt counter.
- Both channels MUST converge on the same ACTIVE flip + custom-token mint so downstream code (C37 session cookie, `/template` redirect) is identical regardless of entry point.

### The Fix (5 files)

1. **[`src/lib/services/verification-token.service.ts`](src/lib/services/verification-token.service.ts:1)** — Added `mintVerificationOtp`, `hashVerificationOtp(uid, code)`, `safeEqualOtpHash`, `isOtpRecordLive`, plus `VERIFICATION_OTP_TTL_MS = 10m` and `VERIFICATION_OTP_LENGTH = 6`.
2. **[`src/lib/actions/registration.session.helpers.ts`](src/lib/actions/registration.session.helpers.ts:51)** — In the PENDING branch, mint an OTP, hash it, and `set` (merge) `verification_code_hash`, `verification_code_expires_at_ms`, `verification_code_attempts: 0` on `users/{uid}` BEFORE dispatching the email. The new `otpCode` is forwarded to the email body.
3. **[`src/lib/services/email.service.tsx`](src/lib/services/email.service.tsx:160)** — `buildVerificationHtml(fullName, url, otpCode?)` now appends a high-contrast monospaced badge under the CTA when `otpCode` is a 6-digit string. Legacy callers without `otpCode` still render the magic-link-only layout.
4. **[`src/lib/actions/verification.auth.actions.ts`](src/lib/actions/verification.auth.actions.ts:1)** — New action `verifyUserEmailCode({ email, code })` looks the user up by email via `adminAuth.getUserByEmail`, runs the same `ACTIVE` flip and custom-token mint as the magic-link path, and removes the OTP fields with `FieldValue.delete()` so the OTP cannot be redeemed twice.
5. **[`src/app/check-inbox/page.tsx`](src/app/check-inbox/page.tsx:1)** — Page now hosts a 6-digit OTP input alongside the magic-link CTA. Auto-focuses the code field when `?email=` is present in the URL. On success the client calls `signInWithCustomToken` and hard-redirects to `/template`, identical to the magic-link surface.

### Files Affected

- `src/lib/services/verification-token.service.ts`
- `src/lib/actions/registration.session.helpers.ts`
- `src/lib/services/email.service.tsx`
- `src/lib/actions/verification.auth.actions.ts`
- `src/app/check-inbox/page.tsx`
- `examples/invoice-manager-reference/lessons/vault/C62-dual-email-verification-otp-magic-link.md` (this file)

### Diagnostics

- `npx eslint "<all 5 files>" --fix` → exit 0.
- `npx tsc -p tsconfig.json --noEmit` → exit 0.
