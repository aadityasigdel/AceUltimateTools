# Contributing

1. Read [AGENTS.md](AGENTS.md) and the relevant document in `docs/`.
2. Keep changes focused and preserve the client-side privacy boundary.
3. Run `npm run build`, `npm run test`, and `npm run lint` before opening a pull request.
4. Describe user-visible behavior, privacy implications, and validation in the pull request.

## Commit checks

This project uses a Husky `pre-commit` hook. After dependencies are installed, every commit runs:

```text
npm run lint
npm test
npm run build
```

If a check fails, the commit is stopped so the issue can be fixed first. Use `git commit --no-verify` only for exceptional local recovery situations.

## Adding a tool

Follow [docs/ADDING_A_TOOL.md](docs/ADDING_A_TOOL.md). A tool should expose a manifest, be lazy-loaded, and own its feature-specific code.
