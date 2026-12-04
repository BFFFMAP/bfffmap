# BFFFMAP email verification (Resend)

BFFFMAP now sends verification emails through Resend instead of Firebase's built-in email sender. Firebase Auth remains the account/password provider and Firestore remains the database. The verification link is a random, one-use, one-hour token; the server validates it and uses Firebase Admin to mark the matching account's email as verified.

## 1. Deploy the site and API together

Deploy this repository as a Vercel project. The static website and the `/api/verification/*` functions must use the same origin. GitHub Pages cannot run these API functions.

## 2. Set up Resend

1. Create a Resend account.
2. Add a domain or sending subdomain that you control in Resend.
3. Add the exact DNS records Resend provides at your domain's DNS host. Wait until Resend shows the domain as verified.
4. Create a sending API key.
5. Set `RESEND_FROM` to an address on that verified domain, for example `BFFFMAP <verify@mail.yourdomain.org>`.

Resend's `onboarding@resend.dev` sender is for testing to the Resend account owner's own address; it is not a production sender for arbitrary members.

## 3. Add Vercel environment variables

In Vercel → Project → Settings → Environment Variables, add:

- `RESEND_API_KEY`: your Resend sending API key.
- `RESEND_FROM`: the sender identity on your verified Resend domain.
- `APP_URL`: the exact public site origin, e.g. `https://www.yourdomain.org` (no trailing slash).
- `FIREBASE_SERVICE_ACCOUNT_JSON`: the complete JSON for a Firebase service account from the same Firebase project used by `js/config.js`.

Keep the service-account JSON and Resend API key in Vercel environment variables only. Never put them in `js/config.js`, HTML, or GitHub.

After adding variables, redeploy the Vercel project.

## 4. Existing Firebase settings

Keep Firebase Email/Password and Google sign-in enabled. Firebase is still used for sign-in, user accounts, Firestore, and secure server-side account verification. Firebase's own verification email template is no longer used by the site.

The Firestore client rules do not need to allow users to write verification-token documents; the server uses the Admin SDK.

## 5. Verify an existing account

Open BFFFMAP on its Vercel deployment, log in with the existing email/password account, and use **Resend verification email**. Open the new Resend message and click its link. Then return to BFFFMAP and log in again so Firebase refreshes the verified status.

The API limits sends to one per minute and five per hour per account. Verification links expire after one hour and can only be used once.
