# Develop and publish the Scena site

The public site lives in `site/`. It builds independently of the review interface in `web/`. Use Node.js 22.18 or newer with npm. Run the following commands from the repository root.

## Preview the site

```sh
npm --prefix site ci
npm --prefix site run dev
```

Open [the home page](http://127.0.0.1:4184/) or [the documentation](http://127.0.0.1:4184/docs/). The development server rebuilds on changes. Refresh the browser to see the result. Set `PORT` to choose a different port.

To share the preview on a tailnet, start the server with `HOST` set to the machine's Tailscale IP. The server serves only the built site. Everyone who can reach that address and port can read it.

## Edit content

- Edit the home page in `site/home.html` and demo copy in `site/content.ts`. The gallery and downloads reuse the demo markup. Test all three formats after changing it.
- Edit site guides under `site/pages/`. Keep one top-level title and use unique section headings. Register new pages in the ordered groups in `site/build.ts`.
- The build imports selected repository guides and the changelog directly. The `imported` map in `site/build.ts` identifies their sources. Update those files when product behavior changes.
- Keep fonts and artwork local. Include the font license alongside each family.

## Verify the production build

```sh
npm --prefix site exec -- playwright install chromium
npm --prefix site test
npm --prefix site run preview
```

Use `CHROMIUM_PATH` to select an existing Chromium executable. The tests launch a temporary server on loopback, visit every page, and check internal links, navigation, search, theme persistence, copy controls, and interactive examples. The preview command serves the last build.

## Publish static files

Set `SITE_URL` to the final HTTPS origin to generate canonical links, the social image URL, and the sitemap. Replace the example hostname before building.

```sh
SITE_URL=https://scena.example.org npm --prefix site run build
```

Publish the contents of `site/dist/` at the root of a static host. Serve directory indexes and return `404.html` with status 404 for unknown paths. Enable compression for HTML, CSS, JS, JSON, Markdown, and SVG. The JS and CSS filenames include content hashes. Revalidate HTML and files with stable names on each deployment.

Check a direct link to `/docs/quickstart/`, open search, then download an example and open it without a network connection. No application server or external font service is required.
