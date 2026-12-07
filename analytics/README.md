# Portfolio analytics (Cloudflare Worker + D1)

Private visit log for [frank-zjiawei.github.io](https://frank-zjiawei.github.io):

- who came (you vs everyone else)
- which pages they opened, in order
- password-protected dashboard on the Worker itself

Free Cloudflare tier is enough for a personal site.

## One-time setup

```bash
cd analytics
npm install

# 1. Log in (opens a browser)
npx wrangler login

# 2. Create the D1 database
npx wrangler d1 create portfolio-analytics
# Copy the database_id from the output into wrangler.toml
# (replace REPLACE_WITH_D1_DATABASE_ID)

# 3. Apply the schema
npm run db:migrate

# 4. Set secrets (pick strong values; do not commit them)
npx wrangler secret put ADMIN_PASSWORD    # dashboard login
npx wrangler secret put OWNER_TOKEN       # marks your own visits as "me"

# 5. Deploy the Worker
npm run deploy
# Note the URL, e.g. https://portfolio-analytics.<your-subdomain>.workers.dev
```

## Wire the portfolio site

In the **repo root** (or GitHub Actions), set build-time env vars:

```bash
NEXT_PUBLIC_ANALYTICS_ENDPOINT=https://portfolio-analytics.<subdomain>.workers.dev
NEXT_PUBLIC_ANALYTICS_OWNER_TOKEN=<same value as OWNER_TOKEN secret>
```

Then rebuild / push the portfolio so `AnalyticsBeacon` can reach the Worker.

For GitHub Actions, add them as repository secrets and export them in
`.github/workflows/deploy.yml` on the Build step:

```yaml
env:
  BASE_PATH: ${{ steps.repo.outputs.base_path }}
  NEXT_PUBLIC_ANALYTICS_ENDPOINT: ${{ secrets.NEXT_PUBLIC_ANALYTICS_ENDPOINT }}
  NEXT_PUBLIC_ANALYTICS_OWNER_TOKEN: ${{ secrets.NEXT_PUBLIC_ANALYTICS_OWNER_TOKEN }}
```

## Mark yourself as "me"

Open once:

```
https://frank-zjiawei.github.io/?__owner=<OWNER_TOKEN>
```

That stores a local flag. Later visits from this browser are tagged as you.
Clear with `?__owner=0`.

## Open the dashboard

```
https://portfolio-analytics.<subdomain>.workers.dev/admin
```

Log in with `ADMIN_PASSWORD`. Filter **别人 / 我自己**, click a session to
see the page path.

## Privacy notes

Stored fields: session id, page path, title, referrer host, locale, coarse
country (from Cloudflare), and a short hash of the user-agent. No names,
emails, or IP addresses are kept in D1.
