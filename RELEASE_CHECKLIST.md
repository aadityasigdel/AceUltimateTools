# Release Checklist

## Version and source

- [ ] Update `version` in `package.json`.
- [ ] Review `BUILD_CHANGES.md`.
- [ ] Confirm the intended commit range is present.
- [ ] Confirm no secrets or generated files are staged.

## Quality gates

- [ ] `npm ci`
- [ ] `npm run lint`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] `npx playwright install chromium` on a new runner
- [ ] `npm run test:e2e`
- [ ] Test the application shell while offline after the first load.
- [ ] Test Word-to-PDF and image export with representative local files.
- [ ] Verify keyboard navigation and visible focus states.

## Deployment (conditional on selected target)

Run only the checks applicable to the deployment target selected for this release. Deployment choices are operational and are not product acceptance criteria; a Docker image is not required for a product release unless the release plan explicitly selects that target.

- [ ] Build and tag the Docker image with the release version.
- [ ] Verify `GET /health` returns `200` and `ok`.
- [ ] Verify client-side routes load directly.
- [ ] Verify HTTPS and HSTS behavior at the ingress.
- [ ] Verify browser cache headers for hashed assets.
- [ ] Verify rollback image/tag is available.

## Privacy and monitoring

- [ ] Confirm no file contents are sent to a server.
- [ ] Confirm local history contains metadata only.
- [ ] Confirm monitoring does not capture filenames or document contents.
- [ ] Configure uptime monitoring against `/health`.
- [ ] Record release notes and known limitations.
