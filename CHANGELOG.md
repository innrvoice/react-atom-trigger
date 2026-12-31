# Changelog

Each version links to its original GitHub release. Dates are publication dates in UTC.
A release may cover several tags. Only published release notes are included.

<!--
Copy this template above the newest entry. Use the exact tag URL and UTC
publication date from GitHub Releases. Write the effect on the reader first.
Use backticks for API names. Omit optional bullets or the entire breaking
changes section when they do not apply. Only include verified changes.

## [X.Y.Z](https://github.com/innrvoice/react-atom-trigger/releases/tag/vX.Y.Z) — YYYY-MM-DD

One sentence about what changes for someone using the library.

- Additional fixes, compatibility notes or maintenance details.

### Breaking changes

- Who needs to act, what to remove and what to use instead.
-->

## [2.1.4](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.1.4) — 2026-12-31

Fixed missed `onEnter` and `onLeave` callbacks when a layout change moves an element across a visibility boundary without scrolling or resizing. For example, collapsing the section above a card can bring it into view.

- Improved detection in scaled scroll containers, near clipped borders and when `overflow` changes.
- Fixed missed crossings for markers with zero width or height. Browser rounding can still delay a notification at a fractional pixel boundary.
- Completed `once` triggers stay idle when observation resumes.
- Updated the examples and migration guide. No changes to your code are required.

## [2.1.3](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.1.3) — 2026-05-21

The runtime API is unchanged. GitHub Actions now generates a CycloneDX software bill of materials (SBOM) for version tags.

- The public Storybook excludes internal interaction tests.
- The project moved to pnpm 11 and updated the README.

## [2.1.2](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.1.2) — 2026-05-13

Simplified how AtomTrigger manages observation internally.

- Clarified when the scheduler takes measurements and added regression tests.

## [2.1.1](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.1.1) — 2026-04-26

Clarified that `threshold` accepts a single number.

- Fixed and optimized the Storybook animation demo.
- Slightly reduced the package bundle size.
- Updated the README.

## [2.1.0](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.1.0) — 2026-04-26

AtomTrigger now ships without the two helper hooks, reducing the bundle size.

### Breaking changes

- Remove imports of `useScrollPosition` and `useViewportSize`. If you still need scroll coordinates or viewport dimensions, measure them in your app.

## [2.0.11](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.0.11) — 2026-04-26

Restored Codecov bundle size reports and the size badge.

- Removed the temporary `size-limit` check and simplified duplicated code.

## [2.0.10](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.0.10) — 2026-04-25

Switched bundle size reporting to a local `size-limit` check and a BundleJS badge.

- Updated the transitive `postcss` dependency.

## [2.0.8](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.0.8) — 2026-04-25

Cleaned up the production bundle and simplified the Storybook demo.

- Simplified how development warnings work and updated tests.

## [2.0.7](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.0.7) — 2026-04-22

Made minor reliability improvements and cleaned up internal code and tests.

## [2.0.6](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.0.6) — 2026-04-12

The release notes describe improvements to server rendering, hydration, child refs and custom scroll roots.

- Disabled hooks retain their last measurement and resume when re-enabled.
- Added compatibility checks for React 16–19 and smoke tests for the package.
- GitHub lists this release under `v2.0.6`. Its notes refer to `v2.0.4`.

## [2.0.3](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.0.3) — 2026-04-09

Expanded tests for how AtomTrigger schedules measurements, handles scroll roots and observes children.

- Separated unit coverage from browser and Storybook checks and added Codecov bundle reports.
- Patched the transitive `undici` dependency in the development tools.

## [2.0.2](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.0.2) — 2026-04-08

Resizing the viewport or scroll container could report a false scroll direction. Events caused by resizing or changes to the root bounds now report `movementDirection` as `"stationary"`.

- Added tests for resize events, geometry and child elements.
- Updated Vite to a patched version.

## [2.0.0](https://github.com/innrvoice/react-atom-trigger/releases/tag/v2.0.0) — 2026-04-08

AtomTrigger now measures visibility itself. You can observe a child element directly and opt into an initial event with `fireOnInitialVisible`.

- Geometry determines when an element enters or leaves. `IntersectionObserver` prompts a new measurement on layout shifts.

### Breaking changes

- Replace `callback` and `behavior` with `onEnter`, `onLeave` or `onEvent`.
- Replace `triggerOnce` with `once` or `oncePerDirection`.
- Remove `scrollEvent` and `dimensions`. Use `rootMargin` to adjust the boundaries previously set with `offset`.
- In 2.0, `useScrollPosition` replaced `useWindowScroll` and `useContainerScroll`, and `useViewportSize` replaced `useWindowDimensions`. Version 2.1 removed both replacement hooks.

## [1.1.1](https://github.com/innrvoice/react-atom-trigger/releases/tag/v1.1.1) — 2026-04-05

Fixed entry events when combining `behavior="enter"` with `triggerOnce={true}`.

- The scroll and dimension hooks now work without `window`. Server rendering no longer triggers `useLayoutEffect` warnings.
- `useContainerScroll` starts with the container’s own scroll position.
- Pending timeouts are cleared on unmount, and `log()` works without `process`.
- Updated `tsdown` and pinned patched versions of `defu` and `picomatch`.

## [1.1.0](https://github.com/innrvoice/react-atom-trigger/releases/tag/v1.1.0) — 2026-03-01

The UMD bundle exposes a new global name for apps that load it directly in a browser.

- Switched the build from Rollup to tsdown and replaced ESLint with Oxlint.

### Breaking changes

- If you load the UMD bundle, replace `window["react-atom-trigger"]` with `window.reactAtomTrigger`.

## [1.0.17](https://github.com/innrvoice/react-atom-trigger/releases/tag/v1.0.17) — 2025-11-18

Pinned the transitive dependency `glob` to 11.1.0 to remove vulnerable versions. The library API and behavior are unchanged.

## [1.0.16](https://github.com/innrvoice/react-atom-trigger/releases/tag/v1.0.16) — 2025-03-29

Updated dependencies.

## [1.0.15](https://github.com/innrvoice/react-atom-trigger/releases/tag/v1.0.15) — 2025-01-14

`useWindowDimensions` returns `Dimensions` from the first render. Pass this value to the `dimensions` prop.

- Corrected types and updated dependencies.

## [1.0.10](https://github.com/innrvoice/react-atom-trigger/releases/tag/v.1.0.10) — 2024-10-19

Updated dependencies.

## [1.0.9](https://github.com/innrvoice/react-atom-trigger/releases/tag/v.1.0.9) — 2023-09-27

Updated the TypeScript configuration.

## [1.0.8](https://github.com/innrvoice/react-atom-trigger/releases/tag/v.1.0.8) — 2023-07-11

Minified the bundle and corrected TypeScript types.

- Updated the README and dependencies, including React and TypeScript.

## [1.0.3](https://github.com/innrvoice/react-atom-trigger/releases/tag/v.1.0.3) — 2022-08-26

Applied minor dependency fixes.

## [1.0.2](https://github.com/innrvoice/react-atom-trigger/releases/tag/v.1.0.2) — 2022-04-14

Implemented basic scroll triggers.
