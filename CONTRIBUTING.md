# Development

Use Node.js 24 and npm from the repository root. No Qt installation is needed for the automated tests.

```sh
npm ci
npm test
npm run package
```

Install the generated VSIX with **Extensions → … → Install from VSIX**.
For a manual smoke test, open the examples folder, follow APP_DIR in include/include.pro with F12 and expand both projects under subdirs/subdirs.pro. Try adding and removing an explicit file in a disposable copy. The file should remain on disk.

The test suite uses TextMate and a simulated VS Code API. To run the additional checks inside VS Code, use absolute paths for both arguments below.

```sh
code --extensionDevelopmentPath=/path/to/qmake-support --extensionTestsPath=/path/to/qmake-support/test/host.cjs
```

For bug reports, include the editor version, OS, Qt kit and a minimal .pro or .pri example without private paths.

## Maintainers

Update package.json, package-lock.json and CHANGELOG.md together. Test the VSIX before tagging. Pushing a tag matching the package version, such as v1.0.0, starts the draft release workflow. Check the notes and attached VSIX before publishing. No Marketplace credentials are required.
