# Generic Reference App Example

Minimal, app-agnostic example showing how to configure `@epicscrum/codesentry` in a consumer repository.

## Files

- `codesentry.config.mjs` — minimal CodeSentry configuration pointing at `src/`.

## Usage

```bash
npm install -D --save-exact @epicscrum/codesentry
npx @epicscrum/codesentry scan
npx @epicscrum/codesentry health --strict
```
