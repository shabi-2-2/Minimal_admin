# ECLIPSE Admin — Authentication Setup Guide

This project uses environment-configured administrator accounts with `bcryptjs` password verification and HS256-signed HTTP-only session cookies (`jose`). No database or external auth provider is required.

---

## 1. Generate a Secure Session Secret

Generate a cryptographically random secret (at least 32 characters; 64 hex characters recommended):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output to `SESSION_SECRET` in `.env.local`.

---

## 2. Generate Bcrypt Password Hashes Locally

Generate a separate bcrypt hash for each of the three administrator passwords using Node.js and the installed `bcryptjs` package (cost factor `12` recommended).

Because Next.js expands `$VAR` expressions in `.env.local` (`dotenv-expand`), escape each `$` in the bcrypt hash as `\$` before pasting it into `.env.local`:

```bash
node -e "const bcrypt = require('bcryptjs'); const pw = process.argv[1]; if (!pw) process.exit(1); console.log(bcrypt.hashSync(pw, 12).replace(/\$/g, '\\\\$'));" "replace-with-strong-password"
```

> **Note:** Wrap passwords in single quotes in zsh/bash if they contain special characters like `$` or `!`, or pass them interactively via stdin so they are not saved in shell history:
>
> ```bash
> node -e "const fs = require('fs'); const bcrypt = require('bcryptjs'); process.stdout.write('Password: '); const pw = fs.readFileSync(0, 'utf8').trim(); console.log(bcrypt.hashSync(pw, 12).replace(/\$/g, '\\\\$'));"
> ```

---

## 3. Configure `.env.local`

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Populate all seven required variables in `.env.local`:

```env
SESSION_SECRET=<64-hex-character-secret>

ADMIN_1_USERNAME=<unique-admin-1-username>
ADMIN_1_PASSWORD_HASH=<bcrypt-hash-for-admin-1>

ADMIN_2_USERNAME=<unique-admin-2-username>
ADMIN_2_PASSWORD_HASH=<bcrypt-hash-for-admin-2>

ADMIN_3_USERNAME=<unique-admin-3-username>
ADMIN_3_PASSWORD_HASH=<bcrypt-hash-for-admin-3>
```

Configuration rules enforced by the server:
- All 7 environment variables are required.
- `SESSION_SECRET` must be at least 32 characters long.
- Each `ADMIN_*_USERNAME` must be non-empty and unique (case-insensitive).
- Each `ADMIN_*_PASSWORD_HASH` must be a valid bcrypt hash (`$2a$`, `$2b$`, or `$2y$`).
- Never commit `.env.local` to version control.

---

## 4. Start the Development Server

```bash
npm run dev
```

Open `http://localhost:3000`.

---

## 5. Test Authentication Flow

1. **Unauthenticated redirect**: Visit `http://localhost:3000` or `http://localhost:3000/dashboard` — you will be redirected to `/login`.
2. **Invalid credentials**: Submit a wrong username or password on `/login` — the API returns HTTP `401` with a generic error (`Invalid username or password.`).
3. **Valid sign-in**: Submit one of the three configured admin accounts — you will receive an HTTP-only `eclipse_admin_session` cookie (`SameSite=Lax`, `Path=/`, 8-hour expiry, `Secure` in production) and be redirected to `/dashboard`.
4. **Authenticated redirect**: While signed in, visit `http://localhost:3000/` or `http://localhost:3000/login` — you will be redirected to `/dashboard`.
5. **Logout**: Click **Sign Out** in the dashboard header (or send `POST /api/auth/logout`) — the session cookie is cleared and `/dashboard` redirects back to `/login`.

---

## 6. Security Limitations of In-Memory Login Throttling

The login endpoint (`POST /api/auth/login`) enforces an in-memory rate limit (5 failed attempts per IP+username and 15 failed attempts per IP within a 15-minute window).

Keep these limitations in mind:
- **Single-process only**: Counters are stored in the Node.js process memory (`Map`). They are not shared across multiple server instances, containers, or serverless invocations.
- **Resets on restart**: Restarting or redeploying the server clears active throttle counters.
- **Proxy headers**: Client IP detection relies on `x-forwarded-for` / `x-real-ip` when behind a reverse proxy. Ensure your reverse proxy overwrites/sanitizes those headers in production.

For multi-instance production deployments, replace `src/lib/login-rate-limit.ts` with a shared store such as Redis or an edge rate limiter.
