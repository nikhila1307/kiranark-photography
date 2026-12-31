# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Public enquiries on the Firebase Spark plan

The public form writes directly to the Firestore `enquiries` collection using
the Firebase client SDK. It does not call Cloud Functions, a Cloudflare Worker,
or another external endpoint. `firestore.rules` allows unauthenticated visitors
to create only validated website enquiries; visitors cannot read, update, or
delete enquiries. Authenticated administrators listed in
`administrators/{authUserUid}` can manage them.

The admin Enquiries page uses a Firestore realtime listener, so newly submitted
enquiries appear while the page is open. To activate public submissions, deploy
the rules in `firestore.rules` and leave “Accept enquiries from the public
website” enabled in Admin → Automations. No service-account key or public API
endpoint is required in the website environment.

Firestore Security Rules validate the document shape and field sizes but cannot
rate-limit public create requests. No paid backend or external verification
service is used in this Spark-plan implementation.

## Public website SEO

The public pages set descriptive page titles, descriptions, social-sharing
metadata, and organization structured data. `public/robots.txt` allows the
public site to be crawled and excludes `/admin/`.

When the public domain is ready, configure `VITE_SITE_URL` as its HTTPS origin
(for example, `https://example.com`) in the production environment before
building. This enables canonical URLs and absolute site URLs in structured
data. The current app is a client-rendered React SPA and its story/gallery
content is loaded from Firestore; add prerendering or server rendering and a
published-content sitemap when preparing the production domain for reliable
indexing of those dynamic detail pages.

## Studio administrator access

Firestore access for studio data requires an administrator allowlist entry.
Before deploying the Firestore rules, use the Firebase Console with a
privileged project account to create `administrators/{authUserUid}` for each
studio administrator, with a string field `role` set to `admin`. The
application can read an authenticated user's own entry to verify access, but
client rules deny all allowlist writes and listing. Add or remove administrators
only through the Firebase Console or a trusted server-side Admin SDK process.

The admin login checks this allowlist, and Firestore rules independently enforce
the same role for every studio data collection. Unlisted authenticated users
retain only the same explicitly public reads as unauthenticated visitors.
