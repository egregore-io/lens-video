# Contributing to Lens Video

Thank you for contributing to `lens-video`.

## Maintainers

- `@earldennison`

## Setup (Windows 10 & Linux)

1. Install Node.js 22+ and Python 3.11+.
2. Install dependencies:
   ```bash
   npm install
   python -m pip install pydantic
   ```
3. Run the full suite:
   ```bash
   npm test
   ```

## Plugin boundary rules

- UI code under `ui/` may import only `@lens/plugin`, `react`, `react-dom`, `lucide-react`, and local relative modules. Do not import Lens internal `@/` paths — `npm run check:imports` enforces this in CI.
- Python code under `lens_video/` may depend only on the Python standard library and `pydantic`.
- Keep all scripts pure Node.js or Python so every command works identically on Windows 10 and Linux.
- Name files, functions, variables, types, and tests after what they do — never include ticket numbers, dates, or version suffixes.

## Pull requests & releases

- Branch from and target `nightly` for pull requests (`main` holds the released state).
- Every pull request must pass CI on both `ubuntu-latest` and `windows-latest`.
- Keep `lens-plugin.json` `version`, `package.json` `version`, and `pyproject.toml` `version` in sync when preparing a release.
- Tagging `vX.Y.Z` builds and publishes the deterministic `.tgz` archive and `.sha256` checksum on GitHub Releases. Lens updates its bundled copy by pinning the new release archive and SHA-256.
