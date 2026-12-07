## C40 — Real Email + Password Required on Registration Form

### Date

2026-08-18

### Incident

After the Turn 4 minimal `register/page.tsx` was created (during the
auto-trigger onboarding fix), the registration form had NO email or
password fields. The submission handler used:

```ts
const credential = await createUserWithEmailAndPassword(
  auth,
  values.full_name + "@example.com", // ← fake email
  "TempPassword123!" // ← hardcoded password
);
```

The user reported: "the email is not saved to the firestore, only the
authentication table." — because the form never even collected a
real email. The fake email was the only Auth record that existed.

### Root Cause

The minimal-page placeholder was too minimal. It existed to wire the
`?onboarding=true` flow without holding the file over the 350-line
gravity ceiling, but it RAISED the email/password fields to the
background and used placeholder values. The form schema was:

```ts
const registerFormSchema = z.object({
  full_name: z.string().min(2, "Please enter your full name."),
  whatsapp_number: z.string().min(8, "Please enter a valid WhatsApp number."),
  // ❌ no email, no password
});
```

### The Law

**The registration form MUST collect the user's real email + a
user-chosen password.** Firebase Auth stores both as the
authentication record; the server action then mirrors the verified
email into the `users/{uid}` Firestore document so the admin hub +
any downstream read sites can find the user by email without a
second Firebase Auth call.

The form schema MUST include:

```ts
const registerFormSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(254),
  password: z.string().min(6).max(128),
  whatsapp_number: z.string().min(8).max(20),
});
```

The server action MUST read the email from the SIGNED idToken
(`decoded.email`) as the source of truth — the client-passed email
is documentation. The action MUST persist the email + `business_id`
to the `users/{uid}` document so the user can be looked up by email
later (e.g. by the Super Admin hub).

### The Fix

1. **Expanded the form schema** (`src/app/register/page.tsx:67`) to
   include `email` + `password` fields with proper zod validation.

2. **Replaced the hardcoded email + password** in the submit handler
   with the user-entered values:

   ```ts
   const credential = await createUserWithEmailAndPassword(
     auth,
     values.email,
     values.password
   );
   ```

3. **Added email to the server action input contract**
   (`src/lib/actions/register.auth.actions.ts`) — the `email` field is
   now required. The server uses the SIGNED idToken email as the
   source of truth but logs a warning if the client-passed email
   differs.

4. **Added error message UI** so Firebase Auth errors surface to the
   user (e.g. "email already in use", "weak password").

5. **Surface errors via `errorMessage` state** instead of just a
   toast — the toast auto-dismisses, but the form-level error stays
   visible until the user re-submits.

### Diagnostic Pattern

When a user reports "the email is not saved to the firestore":

1. Check the registration form schema — does it have an `email` field?
2. Check the submit handler — does it pass `values.email` (or
   `user.email`) to `createUserWithEmailAndPassword`?
3. Check the server action — does it persist `email` to the
   `users/{uid}` document?
4. Check the `users/{uid}` Firestore document — is `email` set?

If the form HAS the email field but the user-doc does NOT, the issue
is in the server action. If the form DOES NOT have the email field, the
issue is in the form schema.

### Files Affected

- [`src/app/register/page.tsx`](src/app/register/page.tsx:1) — Form schema + handler + UI inputs.
- [`src/lib/actions/register.auth.actions.ts`](src/lib/actions/register.auth.actions.ts:1) — `email` field in
  `RegisterUserFromLeadInput` + signed idToken email verification.
