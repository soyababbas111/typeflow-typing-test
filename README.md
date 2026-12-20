# TypeFlow — Typing Speed Test

Precision typing speed test with six timed sessions (1–5 min), five practice modes (Easy Words, Quotes, Numbers & Symbols, Coding, Custom Text), real-time `performance.now()` metrics, optional mechanical keyboard audio, dark/light theme switching, local fallback storage, optional Firebase Google Sign-In & Firestore cloud sync, and an admin panel.

## Local Development

```bash
npm install
npm run dev
```

Build the static production bundle into `dist/`:

```bash
npm run lint
npm run build
```

All built asset links use relative paths (`base: './'`) so `dist/` works from a root domain or a GitHub Pages repository subpath (`/repo-name/`).

## Deploy to GitHub Pages (Automated)

1. Push this repository to GitHub with `main` as your default branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main` (or run **Actions → Deploy TypeFlow to GitHub Pages → Run workflow**).
5. Your built site (`dist/` with `index.html`, `404.html`, `.nojekyll`, `favicon.svg`, and `assets/`) will deploy automatically.

## Firebase Configuration & Authorized Domains

TypeFlow loads its public web SDK config from `firebase-applet-config.json` (which contains client-side Firebase identifiers — no private server secrets or Gemini API keys are required for the static typing test).

- **Signed-out users**: Everything works offline/locally via `localStorage` (history, best score, theme, sound, and custom text).
- **Signed-in users & Admin Panel**: Add your deployed domain(s) in **Firebase Console → Project `arctic-pod-1m2sj` → Authentication → Settings → Authorized domains**:
  - `<your-username>.github.io`
  - Any custom domain (e.g., `yourdomain.com`, `www.yourdomain.com`)
  - No `GEMINI_API_KEY` or `APP_URL` environment variables are needed on GitHub Pages.

## Firestore Security Rules Pre-Launch Checklist

- Verify `firestore.rules` is deployed (`npx eslint firestore.rules` passes cleanly with zero errors).
- Confirm default-deny catch-all (`match /{document=**} { allow read, write: if false; }`) remains at the top of `firestore.rules`.
- Confirm `isAdmin()` checks both `request.auth.token.email_verified == true` and the exact admin email or `/admins/{uid}` document.
- Confirm non-admin users cannot list `/users`, create/edit `/passages`, or read another user's `/results`.
- Confirm signed-out visitors can only list `/passages` where `active == true`.
- Confirm client writes to `/admins` and updates to immutable `/results` are denied.
- Review Firebase Firestore daily free-tier usage quotas in the Firebase Console before sharing broadly.
