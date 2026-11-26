# BTP Deployment Plan — TP-Wizard

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the complete TP-Wizard on SAP BTP Cloud Foundry: CAP backend + 2 React apps (Instandhalter, Approver) + Standalone Approuter, HANA Cloud database, AI Core service binding. No custom roles — every authenticated BTP user gets full access.

**Architecture (Option A — Standard HTML5-Pattern):**
- CAP Node.js backend as a CF app consuming XSUAA, HANA, AI Core
- Both React apps built with Vite and uploaded to HTML5 Repository Service
- Standalone Approuter routes `/wizard/**`, `/approve/**`, `/a2a/**` → backend; static routes → HTML5 Repository
- XSUAA with `authenticated-user` scope only (no custom roles)
- In production, the Vite dev proxies are replaced by Approuter routes; API calls are relative (same origin) and work without change

**Tech Stack:** `mbt build` + `cf deploy`, `@sap/approuter`, `@cap-js/hana`, HANA HDI, HTML5 Repository Service, XSUAA application plan.

**Spec:** This plan + the conversation; existing service definitions in `srv/*.cds`.

## Global Constraints

- **No custom XSUAA roles/scopes.** Both services change from `@requires: 'Instandhalter'/'Approver'` to `@requires: 'authenticated-user'`. The Sessions ownership filter (`createdBy = $user`) stays intact (uses JWT subject, independent of roles).
- **Mocked auth for local dev is preserved.** `cds.requires.auth.kind` for `[development]` profile stays `mocked`; production uses `xsuaa`.
- **API calls are already relative** (`/wizard/...`, `/approve/...`, `/a2a/...`) — no code changes needed in React apps.
- **AI Core binding:** The CF service binding replaces `default-env.json`. The SDK reads VCAP_SERVICES automatically; no code change.
- **`@cap-js/hana` for production only** — SQLite stays for local dev via `[development]` profile.
- **MBT tools** (`mbt build`) produce a deployable `.mtar` archive; `cf deploy <name>.mtar` deploys it.

## Review Focus

- **HANA HDI container auto-create:** `mta.yaml` must include an HDI deployer module; without it the schema never gets deployed and the backend starts with no tables.
- **Approuter `xs-app.json` coverage:** Every CAP endpoint (`/wizard`, `/approve`, `/a2a`, `/odata`, `/$metadata`) must have a route pointing to the backend destination. Missing routes → 404 in production.
- **HTML5 app `manifest.json` naming:** The `applicationName` in each app's `manifest.json` must match the app's route in `xs-app.json`. Mismatch → app not found in HTML5 Repository.
- **XSUAA JWT propagation to CAP:** `cds.requires.auth.kind: 'xsuaa'` and the XSUAA service bound correctly; without it every request is unauthorized in production even though there are no role guards.
- **AI Core in MTA:** The `aicore` service must be listed as a resource in `mta.yaml` and required by the backend module; otherwise it's not bound and `@sap-ai-sdk/langchain` can't find credentials.

---

### Task 1: Drop role guards + add HANA + XSUAA prod config

**Files:**
- Modify: `srv/wizard-service.cds`, `srv/wizard-agent-service.cds`, `srv/approve-service.cds`
- Modify: `package.json` — add `@cap-js/hana` dependency; add `[production]` CDS profile with HANA + XSUAA
- No test changes needed (mocked auth still runs for `[development]`)

**Interfaces:**
- Produces: All three services now require `'authenticated-user'` instead of specific roles. The Sessions `@restrict where: 'createdBy = $user'` on WizardService stays unchanged (it uses `$user` = JWT subject, works with XSUAA).
- Produces: `package.json` `cds` block gets a `[production]` profile:
  ```json
  "[production]": {
    "requires": {
      "auth": { "kind": "xsuaa" },
      "db": { "kind": "hana" }
    }
  }
  ```

- [ ] **Step 1: Change `@requires` in `srv/wizard-service.cds`** — replace every `@requires: 'Instandhalter'` with `@requires: 'authenticated-user'`; keep the `@restrict where: 'createdBy = $user'` on Sessions unchanged.
- [ ] **Step 2: Change `srv/wizard-agent-service.cds`** — `@requires: 'Instandhalter'` → `@requires: 'authenticated-user'`.
- [ ] **Step 3: Change `srv/approve-service.cds`** — `@requires: 'Approver'` → `@requires: 'authenticated-user'`.
- [ ] **Step 4: Install `@cap-js/hana`**
  ```bash
  npm install @cap-js/hana
  ```
- [ ] **Step 5: Add `[production]` profile to `package.json` cds block.**
- [ ] **Step 6: Run backend tests** — `FL_MOCK=true /usr/local/bin/node --experimental-vm-modules node_modules/.bin/jest --no-coverage` → all 53 must pass (mocked auth still works).
- [ ] **Step 7: Commit** — `chore(btp): drop role guards, add hana dep and production CDS profile`.

---

### Task 2: `xs-security.json` + `mta.yaml`

**Files:**
- Create: `xs-security.json`
- Create: `mta.yaml`

**Interfaces:**
- `xs-security.json`: minimal XSUAA config — `xsappname: 'tp-wizard'`, `tenant-mode: dedicated`, `oauth2-configuration.redirect-uris: ['https://*.cfapps.eu12.hana.ondemand.com/**']`. No scopes, no role-templates, no role-collections.
- `mta.yaml` modules:
  1. `tp-wizard-srv` (nodejs) — `path: .`, `build-parameters: builder: npm, build-result: gen/srv`, requires: xsuaa, hana, aicore, html5-repo-runtime (for approuter destination lookup)
  2. `tp-wizard-db-deployer` (hdb) — `path: gen/db`, requires: hana
  3. `tp-wizard-approuter` (approuter.nodejs) — `path: app/approuter`, requires: xsuaa, html5-repo-runtime
  4. `tp-wizard-html5-deployer` (com.sap.application.content) — uploads both HTML5 apps, requires: html5-repo-host
- `mta.yaml` resources: `tp-wizard-xsuaa` (xsuaa/application), `tp-wizard-hana` (hana/hdi-shared), `tp-wizard-aicore` (aicore/extended), `tp-wizard-html5-repo-host` (html5-apps-repo/app-host), `tp-wizard-html5-repo-runtime` (html5-apps-repo/app-runtime)

- [ ] **Step 1: Create `xs-security.json`**:
```json
{
  "xsappname": "tp-wizard",
  "tenant-mode": "dedicated",
  "description": "TP-Wizard Security Descriptor",
  "scopes": [],
  "role-templates": [],
  "oauth2-configuration": {
    "redirect-uris": ["https://*.cfapps.eu12.hana.ondemand.com/**"]
  }
}
```

- [ ] **Step 2: Create `mta.yaml`** with the 4 modules and 5 resources above. Key build parameters for the NodeJS module: `ignore: ["node_modules/", "app/", "default-env.json"]`. Key for the HTML5 deployer: `build-result: resources`.

- [ ] **Step 3: Validate `mta.yaml` syntax** — `npx --yes mbt validate` or just check for YAML parse errors.

- [ ] **Step 4: Commit** — `chore(btp): add xs-security.json and mta.yaml`.

---

### Task 3: Approuter (`app/approver/`) setup

**Files:**
- Create: `app/approuter/package.json`
- Create: `app/approuter/xs-app.json`

**Interfaces:**
- `app/approuter/package.json`: `{ "name": "tp-wizard-approuter", "dependencies": { "@sap/approuter": "^16" }, "scripts": { "start": "node node_modules/@sap/approuter/approuter.js" } }` — pin to `^16` (latest stable).
- `app/approuter/xs-app.json`: routes in order:
  1. `{ "source": "^/wizard/(.*)", "target": "/wizard/$1", "destination": "tp-wizard-srv-api", "authenticationType": "xsuaa" }`
  2. `{ "source": "^/approve/(.*)", "target": "/approve/$1", "destination": "tp-wizard-srv-api", "authenticationType": "xsuaa" }`
  3. `{ "source": "^/a2a/(.*)", "target": "/a2a/$1", "destination": "tp-wizard-srv-api", "authenticationType": "xsuaa" }`
  4. `{ "source": "^/instandhalter/", "target": "/index.html", "service": "html5-apps-repo-rt", "authenticationType": "xsuaa", "sizeLimit": 500 }` → serves Instandhalter app
  5. `{ "source": "^/approver/", "target": "/index.html", "service": "html5-apps-repo-rt", "authenticationType": "xsuaa", "sizeLimit": 500 }` → serves Approver app
  6. `{ "source": "^/", "target": "/instandhalter/index.html", "service": "html5-apps-repo-rt" }` → default redirect
  - `"destinations"` section in xs-app.json: `[{ "name": "tp-wizard-srv-api", "url": "~{srv-url}", "forwardAuthToken": true }]`
  - `"logout": { "logoutEndpoint": "/logout" }`

- [ ] **Step 1: Create `app/approuter/package.json`** with `@sap/approuter ^16`.
- [ ] **Step 2: Create `app/approuter/xs-app.json`** with 6 routes as above.
- [ ] **Step 3: `npm install` in `app/approuter/`**.
- [ ] **Step 4: Commit** — `chore(btp): add standalone approuter with xs-app.json routes`.

---

### Task 4: HTML5 app descriptors + build config

**Files:**
- Create: `app/instandhalter/manifest.json`
- Create: `app/approver/manifest.json`
- Modify: `app/instandhalter/vite.config.ts` — set `base: '/instandhalter/'` for production
- Modify: `app/approver/vite.config.ts` — set `base: '/approver/'` for production
- Modify: `mta.yaml` — reference the two app build outputs correctly

**Interfaces:**
- `app/instandhalter/manifest.json`:
```json
{
  "_version": "1.59.0",
  "sap.app": { "id": "tp.wizard.instandhalter", "applicationVersion": { "version": "1.0.0" } },
  "sap.ui5": { "dependencies": { "minUI5Version": "1.0.0" } }
}
```
- `app/approver/manifest.json`: same structure with `id: "tp.wizard.approver"`.
- Vite `base` path: in production (`!DEV`), set `base: '/instandhalter/'` so all asset URLs are prefixed correctly when served from HTML5 Repository. Use `process.env.NODE_ENV === 'production' ? '/instandhalter/' : '/'`.

- [ ] **Step 1: Create `app/instandhalter/manifest.json`**.
- [ ] **Step 2: Create `app/approver/manifest.json`**.
- [ ] **Step 3: Update `vite.config.ts` in both apps** — add `base` conditional.
- [ ] **Step 4: Test local build** — `npm --prefix app/instandhalter run build` and `npm --prefix app/approver run build` must succeed. Check that `dist/index.html` references assets with the base prefix.
- [ ] **Step 5: Commit** — `chore(btp): add HTML5 manifest.json and configure Vite base paths`.

---

### Task 5: `mbt build` and smoke test

**Files:**
- No new files; validates everything from Tasks 1–4

**Interfaces:**
- `mbt build` runs successfully and produces `mta_archives/<name>.mtar`.
- `cf deploy` smoke test: not run here (needs live BTP subaccount); instead validate the archive structure.

- [ ] **Step 1: Install MBT tools if not present**:
```bash
npm install --global mbt
```
- [ ] **Step 2: Run `mbt build`** from repo root. Check for errors.
- [ ] **Step 3: Inspect the archive** — `ls mta_archives/` should show the `.mtar` file; unzip and verify the structure contains `srv`, `db`, `approuter` modules.
- [ ] **Step 4: Verify `cds build --production` works** — `npx cds build --production` generates `gen/srv` and `gen/db`.
- [ ] **Step 5: Commit** — `chore(btp): verified mbt build produces deployable archive`.

---

## Self-Review

**Spec coverage:**
- No roles → `authenticated-user` on all services ✓
- CAP on CF → NodeJS module in mta.yaml ✓
- HANA → `@cap-js/hana` + `[production]` profile + HDI deployer ✓
- HTML5 Repository → manifest.json + deployer module + Vite base paths ✓
- Approuter → xs-app.json with all 3 backend routes + 2 frontend routes ✓
- AI Core → aicore resource in mta.yaml ✓
- Local dev unchanged → `[development]` profile still mocked ✓

**Review Focus coverage:**
- HDI deployer module in mta.yaml → Task 2 ✓
- All CAP endpoints covered in xs-app.json → Task 3 ✓
- HTML5 app naming consistency manifest↔xs-app.json → Tasks 3+4 ✓
- XSUAA JWT propagation → `kind: 'xsuaa'` in `[production]` profile → Task 1 ✓
- AI Core binding in mta.yaml → Task 2 ✓

**What a deployer still needs to do manually (not in this plan):**
- Create a BTP subaccount + Cloud Foundry space
- Run `cf login` and `cf deploy mta_archives/<name>.mtar`
- Confirm HANA Cloud instance exists in the subaccount
- Confirm AI Core service is entitled and a deployment for `gpt-5` exists
