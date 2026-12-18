# Firebase authentication setup for BFFFMAP

The site code now requires verified email addresses for email/password accounts and supports Google sign-in. Complete these one-time Firebase Console steps before deploying the new version.

## 1. Enable sign-in providers

1. Open Firebase Console → Authentication → Sign-in method.
2. Enable **Email/Password**.
3. Enable **Google** and choose a project support email.
4. Save both providers.

## 2. Add authorized domains

In Authentication → Settings → Authorized domains, add every domain used to serve BFFFMAP, including its GitHub Pages hostname and any custom domain. Google popup sign-in will fail if the current site hostname is not authorized.

## 3. Configure verification emails

In Authentication → Templates, review the **Email address verification** template. Set the sender name and message to match BFFFMAP. The website sends verification messages through Resend. Firebase Auth still stores the verified-email flag, which the private API updates after a valid one-time verification link is opened.

## 4. Publish Firestore rules

Open Firestore Database → Rules and publish the contents of `firestore.rules` from this repository. The updated rules:
- Require a verified Firebase email for reading member profiles and using protected account features.
- Let members edit only their own basic profile fields.
- Restrict custom titles, title colors, moderator verification, and directory ordering to the configured administrator UID.
- Keep email, username, and account creation metadata outside the admin profile editor.

## 5. Check the administrator account

The configured administrator UID is in `js/config.js`. Sign in to that account and verify its email address before using the admin tools. The admin account remains identified by UID; the profile's moderator checkbox does not grant or revoke administrator access.

## Notes

- Google accounts arrive with a provider-verified email, so they do not need a separate BFFFMAP verification email.
- New Google users are asked to choose a unique BFFFMAP username the first time they sign in.
- Existing email/password members must verify their email before the site will show their account session or member directory.
- Firebase web configuration in `js/config.js` is client configuration, not a server secret. Keep service-account private keys and other server credentials out of the repository.
