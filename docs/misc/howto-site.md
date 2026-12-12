# Develop and publish the Scena site

Astro generates the public site in `site/dist/`. The review interface in `web/` has a separate build. Use Node.js 24 with npm to match CI. Run the following commands from the repository root.

## Preview the site

```sh
npm --prefix site ci
npm --prefix site run dev
```

Open [the home page](http://localhost:4184/) or [the documentation](http://localhost:4184/docs/). Astro reloads the page when you edit a source file. Set `PORT` to choose a different port.

Stop the development server before using the same port for a production preview.

```sh
npm --prefix site run dev -- stop
```

## Edit content

- Edit the home page in `site/src/pages/index.astro` and its components in `site/src/components/`. The demo, gallery, and downloads share the markup in `site/src/samples/` and copy in `site/content.ts`. Test all three formats after changing it.
- Edit site guides under `site/pages/`. Keep one top-level title and use unique section headings. Register new pages in the ordered groups in `site/guides.ts`.
- The build imports selected repository guides and the changelog directly. The `imported` map in `site/guides.ts` identifies their sources. Update those files when product behavior changes.
- Use Tailwind utilities with the `tw:` prefix in Astro templates. Keep the typography, responsive layouts, and motion in the page stylesheets. The site supplies its own reset.
- Keep fonts and artwork in `site/public/assets/`. Include the font license alongside each family.

## Verify the production build

```sh
npm --prefix site exec -- playwright install chromium
npm --prefix site test
npm --prefix site run preview
```

Use `CHROMIUM_PATH` to select an existing Chromium executable. The tests launch a temporary server on loopback, visit every page, and check internal links, navigation, search, theme persistence, copy controls, and interactive examples. The preview command serves the last build on loopback. To share it on a tailnet, set `HOST` to the machine's Tailscale IP when you run `npm --prefix site run preview`. Anyone who can reach that address and port can read the site.

## Publish static files

Set `SITE_URL` to the final HTTPS origin to generate canonical links, the social image URL, and the sitemap. Replace the example hostname before building.

```sh
SITE_URL=https://scena.example.org npm --prefix site run build
```

Publish the contents of `site/dist/` at the root of a static host. Serve directory indexes and return `404.html` with status 404 for unknown paths. Enable compression for HTML, CSS, JS, JSON, Markdown, and SVG. The JS and CSS filenames include content hashes. Revalidate HTML and files with stable names on each deployment.

Check a direct link to `/docs/quickstart/`, open search, then download an example and open it without a network connection. No application server or external font service is required.

## Deploy to Cloudflare Workers

The Worker serves static files from `site/dist/`. Keep the repository checkout intact because Astro also reads `docs/` and `CHANGELOG.md`.

Start at the repository root. The test suite ends with a Wrangler dry run that checks the deployment configuration without uploading files.

```sh
cd site
npm ci
npm test
npx wrangler dev --local
```

Open the local URL that Wrangler prints. Check the documentation, the 404 page, and all three downloads. Cloudflare redirects each `artifact.html` request to a URL without the extension. The browser should still save an HTML file.

For the first deployment, run `npx wrangler login` and verify the account with `npx wrangler whoami`. Run `npx wrangler deploy` from `site/` to publish the build. Set `SITE_URL` to the production origin for subsequent builds.

### Automatic deployments

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) publishes [the Scena site](https://scena-site.marcosoliveira.workers.dev/) from `vmarcosp/scena`. Pushes to `main` update production. Other branches get a preview URL. Both use the watch paths below.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | `site` |
| Build command | `npm run build` |
| Production deploy command | `npx wrangler deploy` |
| Preview command | `npx wrangler preview` |
| Build watch paths | `site/*`, `docs/*`, `CHANGELOG.md` |
| Build environment | `NODE_VERSION=24` and `SITE_URL=https://scena-site.marcosoliveira.workers.dev` |

GitHub Actions runs the site tests separately. Workers Builds publishes on push without waiting for the GitHub Actions result. After a push, check the commit SHA in the Worker’s Builds tab and confirm that the Site workflow passed on GitHub.

If a push starts GitHub Actions but no Cloudflare build appears, check the changed paths first. Then open [Installed GitHub Apps](https://github.com/settings/installations) and select **Configure** next to **Cloudflare Workers & Pages**. Under **Repository access**, confirm that the app can access `vmarcosp/scena`. A successful manual build alone does not verify push delivery.
