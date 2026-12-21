# Coding Lab hosting

Coding Lab runs on the beghin-mcq Cloudflare Worker with the coding-lab-data D1 database. The public address is https://beghin-mcq.beghin.workers.dev/.

From the repository root, install the dependencies declared in hosted and run its build:

```sh
cd hosted
npm ci
node build.mjs
cd ../public-host
npx wrangler deploy --config wrangler.direct.jsonc
```

The Cloudflare account owner needs permission to deploy the Worker and manage its D1 binding. Keep the existing Worker secrets and D1 database when deploying updates. Keep database backups and credentials outside this repository.

The original wrangler.jsonc and worker.js are retained for reference to the former reverse proxy. Use wrangler.direct.jsonc for deployments of the active site.
