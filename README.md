# All in Rubik

Monorepo (npm workspaces) for the Rubik's cube apps.

```text
apps/
  cubelap/       Timer app (sessions, stats, smart cube / smart timer, trainer)
  cubelore/      Learning app (CFOP catalog, academy lessons, PLL recognition)
  cubelore-api/  Small API server for cubelore
packages/
  shared/        Shared UI components, algorithm data, formula utilities, global CSS
docs/            Design notes
```

## Scripts

```bash
npm install
npm run dev            # cubelap + cubelore
npm run build
npm test
npm run lint
```

Per app: `dev:cubelap`, `build:cubelap`, `test:cubelap`, `dev:cubelore`, `dev:cubelore:full`, ...
