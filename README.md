# finances-signin

The sign-in and consent page for a personal Supabase project's OAuth 2.1 server. When Claude connects to the owner's read-only finances connector, Supabase sends the browser to `oauth/consent` here. The owner signs in with email and password, sees which app is asking and which scopes, and approves or denies.

- Served by GitHub Pages at https://eubanksd55.github.io/finances-signin/oauth/consent
- Why it is here: Supabase Edge Functions serve HTML as plain text on the default domain, so the page needs a static host.
- No secrets. It holds only the project URL and the publishable key, which are meant to be public. Data is protected by sign-in, an owner-only check in the connector and row-level security. Sign-ups are off.
- Nothing is stored in the browser. The session lives in the page's memory and is signed out (this session only) after the decision.
- No third-party scripts: it calls the Supabase Auth API with `fetch`. A Content Security Policy allows scripts and styles from this site only and network calls to the Supabase project only.

The connector, the database and the setup steps live in the owner's private `finances` repo.
