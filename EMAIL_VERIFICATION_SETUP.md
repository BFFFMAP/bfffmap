# Email verification (GitHub Pages)

BFFFMAP uses **Firebase Auth built-in email verification**. No Resend, no Vercel API, no server.

Site URL: **https://bfffmap.github.io/bfffmap**

## One-time Firebase console checks

1. **Authentication → Sign-in method → Email/Password** → Enabled
2. **Authentication → Settings → Authorized domains** must include:
   - `localhost`
   - `bfffmap.firebaseapp.com`
   - `bfffmap.github.io`
3. **Authentication → Templates → Email address verification**
   - Optional: customize the message
   - Action URL can stay default; the app requests continue URL `https://bfffmap.github.io/bfffmap/account.html`

## User flow

1. Create account on the site
2. Firebase emails a verification link
3. User clicks the link
4. Return to the site and log in

**Resend verification email** on the account page works while signed in with an unverified password account.

## What was removed

The old Resend + `/api/verification/*` (Vercel) system does not run on GitHub Pages and is no longer used.
