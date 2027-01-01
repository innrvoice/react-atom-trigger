# react-atom-trigger

[![codecov](https://codecov.io/gh/innrvoice/react-atom-trigger/branch/master/graph/badge.svg)](https://codecov.io/gh/innrvoice/react-atom-trigger)
[![bundle size](https://codecov.io/github/innrvoice/react-atom-trigger/branch/master/graph/bundle/react-atom-trigger-esm/badge.svg)](https://app.codecov.io/github/innrvoice/react-atom-trigger/bundles/master/react-atom-trigger-esm)

[Live examples](https://atomtrigger.visiofutura.com/#examples) · [API reference](https://atomtrigger.visiofutura.com/docs#docs-props) · [Changelog](https://github.com/innrvoice/react-atom-trigger/blob/master/CHANGELOG.md) · [Storybook](https://sb.atomtrigger.visiofutura.com/)

Run a callback when an element enters or leaves the viewport or a scroll container in React.
For example, start an action when 75% of a card comes into view and stop it only when the card leaves completely.

Use a marker to detect a section boundary, or wrap a single element to measure the fraction of its area in view.
Set `rootMargin` to account for a fixed header.

## Install

```bash
# pnpm
pnpm add react-atom-trigger

# npm
npm install react-atom-trigger

# yarn
yarn add react-atom-trigger
```

The package declares `engines.node >=22.13.0`. Your package manager and its configuration determine how it handles older Node.js versions.
The React peer dependency covers React 16.8 through 19.x.

Upgrading from v1 or v2.0? The [migration guide](https://github.com/innrvoice/react-atom-trigger/blob/master/MIGRATION.md) covers the v2 API and the removal of `useScrollPosition` and `useViewportSize` in v2.1.
To keep the v1 API, install `react-atom-trigger@^1`.

## Quick start

For ordinary page scrolling, omit both `root` and `rootRef`. AtomTrigger measures visibility against the browser viewport.
Place this section below the visible part of the page and scroll down.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function Pricing(): React.ReactElement {
  return (
    <AtomTrigger onEnter={() => console.log('Pricing entered the viewport')}>
      <section>Pricing</section>
    </AtomTrigger>
  );
}
```

### Observe a card inside a scrollable panel

If React renders the panel, pass the same ref to the panel's `ref` and AtomTrigger's `rootRef`.
If the panel already exists in the host page, pass its DOM element to `root` instead.
[Compare the three examples](https://atomtrigger.visiofutura.com/docs#docs-viewport).

Scroll inside this box. At 75% visible area, the card logs `enter`. Scroll back until only 30% remains.
The card stays active until it is fully outside the box, when it logs `leave`.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function CardExample() {
  const rootRef = React.useRef<HTMLDivElement>(null);

  return (
    <div ref={rootRef} style={{ height: 240, overflowY: 'auto' }}>
      <div style={{ height: 300 }}>Scroll down to reveal the card.</div>
      <AtomTrigger
        rootRef={rootRef}
        threshold={0.75}
        onEnter={() => console.log('enter')}
        onLeave={() => console.log('leave')}
      >
        <article style={{ height: 160 }}>Observed card</article>
      </AtomTrigger>
      <div style={{ height: 300 }}>Scroll back up.</div>
    </div>
  );
}
```

[Try the threshold example in Storybook](https://sb.atomtrigger.visiofutura.com/?path=/story/atomtrigger-demo-child-mode--threshold-child-mode)

### Trigger at a section boundary

Place a marker where the section starts. With a 100 px fixed header, a negative top margin excludes the covered strip.
Here the window is the root. The marker can emit one `enter` and one `leave`.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function SectionMarker(): React.ReactElement {
  return (
    <AtomTrigger
      rootMargin={[-100, 0, 0, 0]}
      oncePerDirection
      onEvent={event => console.log(event.type, event.position)}
    />
  );
}
```

### Handle content already in view

The first measurement establishes the starting state silently by default.
Set `fireOnInitialVisible` to emit an initial `enter` if the target already meets the entry condition.
Check `event.isInitial` to distinguish that event from later transitions, including after scroll restoration.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function RestoredScrollExample(): React.ReactElement {
  return (
    <AtomTrigger
      fireOnInitialVisible
      onEnter={event => console.log(event.isInitial ? 'started in view' : 'entered later')}
    />
  );
}
```

## How it works

AtomTrigger measures the overlap between the target and the root rectangle adjusted by `rootMargin`.
Scroll, resize and browser observer notifications can trigger a new measurement.
`IntersectionObserver` can signal a boundary crossing even when the layout moves without scrolling.
The measured rectangles determine which events fire.

Measurements are discrete. A target can cross a boundary and return between measurements.
Without an observer notification, a position-only change can go unnoticed until another check.
Browser rounding near a fractional pixel boundary can delay a notification, especially for a zero-size marker.
Give the marker a nonzero width and height when you need a precise boundary.
An overlap does not establish whether a person saw the content or an overlay covered it.

## Choosing a React visibility API

- For a boolean in-view state, consider `useInView` from `react-intersection-observer`. It also offers `useOnInView` for callbacks.
- Use AtomTrigger when you want an entry threshold, a full exit before `leave`, and event data such as initial visibility, movement and counts.
- Moving from `react-waypoint`? Set `rootRef` for a scroll container, check whether you need an initial event, and adapt your handlers to the [event payload](https://atomtrigger.visiofutura.com/docs#docs-event-payload).

## Child mode

Wrap exactly one element when the threshold should depend on its size. A DOM element such as `<article>` works directly.
For a custom component, forward the received ref to the DOM node you want to measure.
Use `React.forwardRef` in React 18 and earlier. In React 19 a function component can also accept `ref` as a prop.

If callbacks stay silent, check the ref or try a plain DOM wrapper. See [custom components](https://atomtrigger.visiofutura.com/docs#docs-custom-components).

## API

```ts
interface AtomTriggerProps {
  onEnter?: (event: AtomTriggerEvent) => void;
  onLeave?: (event: AtomTriggerEvent) => void;
  onEvent?: (event: AtomTriggerEvent) => void;
  children?: React.ReactNode;
  once?: boolean;
  oncePerDirection?: boolean;
  fireOnInitialVisible?: boolean;
  disabled?: boolean;
  threshold?: number;
  root?: Element | null;
  rootRef?: React.RefObject<Element | null>;
  rootMargin?: string | readonly [number, number, number, number];
  className?: string;
}
```

### Props in short

- `onEnter` and `onLeave` handle individual events. `onEvent` receives both.
- `children` selects one element to observe. Without a child, the component renders its own marker.
- `once` allows the first emitted event, including an initial enter if enabled. It takes precedence over `oncePerDirection`.
- `oncePerDirection` allows one `enter` and one `leave` in either order.
- `fireOnInitialVisible` emits an initial enter when the target meets the entry condition as observation starts.
- `disabled` pauses observation without unmounting.
- `threshold` sets the minimum fraction of target area for `enter` from 0 to 1. The default `0` requires positive overlap. After activation, `leave` requires zero overlap.
- Omit `rootRef` and `root` to use the browser viewport. Use `rootRef` for a React ref or `root` for an existing DOM element. If both are present, `rootRef` wins.
- `rootMargin` adjusts the root edges. Use a string with pixels or percentages, or a four-number tuple in pixels ordered top, right, bottom, left.
- `className` styles the internal marker.

## Event payload

```ts
type AtomTriggerEvent = {
  type: 'enter' | 'leave';
  isInitial: boolean;
  entry: AtomTriggerEntry;
  counts: {
    entered: number;
    left: number;
  };
  movementDirection: 'up' | 'down' | 'left' | 'right' | 'stationary' | 'unknown';
  position: 'inside' | 'above' | 'below' | 'left' | 'right' | 'outside';
  timestamp: number;
};
```

```ts
type AtomTriggerEntry = {
  target: Element;
  rootBounds: DOMRectReadOnly | null;
  boundingClientRect: DOMRectReadOnly;
  intersectionRect: DOMRectReadOnly;
  isIntersecting: boolean;
  intersectionRatio: number;
  source: 'geometry';
};
```

The library computes `entry` from the measured rectangles. Its `source` is `geometry`.

`isInitial` is `true` only for the synthetic first `enter` created by
`fireOnInitialVisible`.

## Notes

- With no child, AtomTrigger renders a small marker. Give it dimensions with `className` if you need an area threshold on that marker.
- If `root` or `rootRef.current` is explicitly `null`, observation pauses until the element is available. Omit both to observe the viewport.
- `movementDirection` describes the target. A target often moves up as you scroll down.

## Migration from v1

Replace `callback` and `behavior` with `onEnter`, `onLeave` or `onEvent`. Replace `triggerOnce` with `once` or `oncePerDirection`.
Remove `scrollEvent` and `dimensions`. For a 100 px header, change `offset={[100, 0, 0, 0]}` to `rootMargin={[-100, 0, 0, 0]}`.
See the [v1 migration examples](https://github.com/innrvoice/react-atom-trigger/blob/master/MIGRATION.md).

## Build output

This package is built with `tsdown`.

```text
lib/index.js
lib/index.umd.js
lib/index.d.ts
```

When the UMD bundle is loaded directly in the browser, the library is exposed as `window.reactAtomTrigger`.

## Examples

### Storybook

Try [sentinel mode](https://sb.atomtrigger.visiofutura.com/?path=/story/atomtrigger-demo-sentinel-mode--default), [child mode](https://sb.atomtrigger.visiofutura.com/?path=/story/atomtrigger-demo-child-mode--threshold-child-mode) or the [animated scene](https://sb.atomtrigger.visiofutura.com/?path=/story/examples-extended-demo--demo).
AtomTrigger fires the callbacks. The demo animates the scene.

Run `pnpm storybook` from the repository for the local demos and internal interaction tests.

### Interactive examples

Open an example to try the controls and inspect its event log. Expand **View source code** to copy the TSX and CSS.

| Live example                                                                                     | What to look for                                                                         |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| [Basic sentinel](https://atomtrigger.visiofutura.com/#example-basic-sentinel)                    | Scroll a marker into view and back out.                                                  |
| [Card threshold](https://atomtrigger.visiofutura.com/#example-child-mode-threshold)              | Enter at 75%, stay active at 30% and leave at zero overlap.                              |
| [Fixed header](https://atomtrigger.visiofutura.com/#example-fixed-header-offset)                 | Exclude the 96 px header with a negative top margin.                                     |
| [Initial visibility](https://atomtrigger.visiofutura.com/#example-initial-visible-on-load)       | Check `isInitial` when the marker starts in view.                                        |
| [Horizontal container](https://atomtrigger.visiofutura.com/#example-horizontal-scroll-container) | Move the target across the left and right edges.                                         |
| [Layout shift](https://atomtrigger.visiofutura.com/#example-layout-shift-without-scroll)         | Expand and collapse content above a marker to trigger leave and enter without scrolling. |

## Security / SBOM

Tagged releases publish a CycloneDX SBOM generated from the pnpm lockfile.

Security and compliance tooling can use the SBOM to inspect dependency metadata.

## Development

```bash
pnpm install
pnpm lint
pnpm test
pnpm test:coverage
pnpm test:storybook
pnpm build
pnpm format:check
```

Coverage note:

- `pnpm test:coverage` is the official unit coverage signal used in CI and Codecov.
- `pnpm test:storybook` is a separate browser regression gate and is not merged into the official coverage number.

## Storybook (Static Build)

Build:

```bash
pnpm build:sb
```

Output:

`storybook-static/`
