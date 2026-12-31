# react-atom-trigger API

[Live examples](https://atomtrigger.visiofutura.com/#examples) · [Props and event reference](https://atomtrigger.visiofutura.com/docs#docs-props)

The package declares Node.js `>=22.13.0` and a React peer range of 16.8 through 19.x.
Package managers can warn or fail on an unsupported Node.js version depending on their configuration.

## What `<AtomTrigger />` Actually Does

Run a callback when a marker or an element enters or leaves the viewport or a scroll container.
AtomTrigger compares the target rectangle with the root rectangle adjusted by `rootMargin`.
This measures geometric overlap. An overlay can still hide the target from the user.

Scrolling, resizing and browser observer notifications can trigger measurements.
`IntersectionObserver` can signal layout shifts without a scroll. AtomTrigger calculates events from the measured rectangles.
It can miss a transition that starts and ends between measurements. A change in position without an observer notification may only become apparent at the next check.
Browser rounding near a fractional pixel boundary can delay a notification, especially for a zero-size marker.
Give the marker a nonzero width and height when you need a precise boundary.

## Sentinel Mode vs Child Mode

Use a sentinel for a section boundary and a single child for a percentage of an element's area.
The JSX fragments below assume `import { AtomTrigger } from 'react-atom-trigger'` in the surrounding component file.

### 1. Sentinel Mode

If you render it like this:

```tsx
<AtomTrigger onEnter={() => console.log('entered')} />
```

AtomTrigger renders a small `<div>` with `display: table`. A zero width or height counts as 1 px in measurements.
Give the marker dimensions with `className` if you want an area threshold.

### 2. Child Mode

Wrap the element you want to measure. The threshold applies to the area of this section.

```tsx
<AtomTrigger threshold={0.75} onEnter={() => console.log('At least 75% in view')}>
  <section>Pricing</section>
</AtomTrigger>
```

### Important Constraint

Pass a single React element that exposes a DOM node. Multiple siblings, a fragment or a string cannot serve as the observed child.

### Custom Components

A custom component must pass the received ref to a DOM element. Use `React.forwardRef` for React 18 and earlier.
This example also works in React 19.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

const Card = React.forwardRef<HTMLDivElement, { children: React.ReactNode }>(function Card(
  { children },
  ref,
) {
  return <div ref={ref}>{children}</div>;
});

export function CardExample() {
  return (
    <AtomTrigger threshold={0.5} onEvent={event => console.log(event.type)}>
      <Card>Pricing</Card>
    </AtomTrigger>
  );
}
```

In React 19 a function component can also receive `ref` as a prop.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

function Card({ children, ref }: { children: React.ReactNode; ref?: React.Ref<HTMLDivElement> }) {
  return <div ref={ref}>{children}</div>;
}

export function CardExample() {
  return (
    <AtomTrigger threshold={0.5} onEvent={event => console.log(event.type)}>
      <Card>Pricing</Card>
    </AtomTrigger>
  );
}
```

**Counterexample — the component drops the ref.** The card renders but AtomTrigger cannot measure it.

```tsx
function Card({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
}
```

If callbacks stay silent, check that the ref reaches a DOM node. The published bundles omit development warnings.
For a component you cannot change, observe a wrapper around it. The wrapper's dimensions determine the threshold.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function ObservedWrapper({ children }: { children: React.ReactNode }) {
  return (
    <AtomTrigger threshold={0.5} onEvent={event => console.log(event.type)}>
      <div>{children}</div>
    </AtomTrigger>
  );
}
```

## Props

```tsx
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

### `onEnter`

Runs when an inactive target meets the entry condition, or on the initial measurement if you opt in.

### `onLeave`

Runs when an active target has no area left inside the adjusted root. Dropping below the entry threshold alone keeps it active.

### `onEvent`

Receives both event types before the corresponding `onEnter` or `onLeave` handler.

```tsx
<AtomTrigger onEvent={event => console.log(event.type, event.counts)} />
```

### `once`

Allows just the first emitted event. If the target starts active and initial enter is suppressed, the first event can be `leave`.
When both flags are set, `once` takes precedence.

### `oncePerDirection`

Allows one `enter` and one `leave` in either order. The limit applies to event types, regardless of scroll direction.

### `fireOnInitialVisible`

By default the first measurement sets the active state silently. Set this prop to receive an initial `enter`
when the target already meets the entry condition as observation starts.

#### What This Prop Does

An initial enter has `event.isInitial === true`. It counts toward `once` and uses the enter allowance for `oncePerDirection`.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function RestoredStateExample() {
  return (
    <AtomTrigger
      fireOnInitialVisible
      onEnter={event => {
        if (event.isInitial) {
          console.log('started visible after load');
          return;
        }

        console.log('entered later');
      }}
    />
  );
}
```

### `disabled`

Pauses observation while the component remains mounted. When observation resumes, the first measurement establishes a fresh starting state. Emitted event counts persist across the pause.

### `threshold`

The intersection ratio is the area of the target inside the adjusted root divided by the target's total area.
A threshold of `0` (the default) requires some positive overlap. For values above `0` through `1`, the measured ratio must reach or exceed the threshold to activate the target.

For a card starting outside with `threshold={0.75}`:

| Area inside the root | Active | Event   |
| -------------------- | ------ | ------- |
| 0%                   | No     | None    |
| 74%                  | No     | None    |
| 75%                  | Yes    | `enter` |
| 30%                  | Yes    | None    |
| 0%                   | No     | `leave` |

A card twice as tall as the adjusted root can have at most 50% of its area inside it.
Use a lower threshold or a marker if the card cannot fit.

#### Sentinel vs Child Mode

A marker measures its own area. For a percentage of a card, wrap the card in `AtomTrigger`.

### `root`

Omit both `root` and `rootRef` for the browser viewport. Pass a DOM element to measure relative to its bounding rectangle.
Passing `root={null}` pauses observation until you supply an element.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function ContainerMarker({ containerElement }: { containerElement: HTMLDivElement | null }) {
  return <AtomTrigger root={containerElement} onEnter={() => console.log('entered container')} />;
}
```

### `rootRef`

Use a ref for a container rendered in JSX. If both props are supplied, `rootRef` takes precedence.

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function ScrollBox() {
  const containerRef = React.useRef<HTMLDivElement>(null);

  return (
    <div ref={containerRef} style={{ height: 320, overflowY: 'auto' }}>
      <div style={{ height: 600 }} />
      <AtomTrigger
        rootRef={containerRef}
        onEnter={() => {
          console.log('entered scroll box');
        }}
      />
      <div style={{ height: 600 }} />
    </div>
  );
}
```

If `rootRef.current` is still `null`, observation pauses until the ref resolves to a real DOM
element.

### `rootMargin`

Positive margins expand the trigger zone. Negative margins shrink it. Strings accept one to four values in CSS margin order, in pixels or percentages. A unitless zero is valid.
Top and bottom percentages use the root height. Left and right percentages use the root width.

Exclude a 100 px fixed header.

```tsx
<AtomTrigger rootMargin="-100px 0px 0px 0px" onEnter={() => console.log('entered')} />
```

Exclude the header and an 80 px footer.

```tsx
<AtomTrigger rootMargin="-100px 0px -80px 0px" onEnter={() => console.log('entered')} />
```

The equivalent pixel tuple uses top, right, bottom and left in that order.
The package exports `RootMarginTuple` as `readonly [number, number, number, number]`.

```tsx
<AtomTrigger rootMargin={[-100, 0, -80, 0]} onEnter={() => console.log('entered')} />
```

### `className`

Applies only to the sentinel.

In child mode, style the child instead.

## Event Payload

```tsx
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

### `isInitial`

`true` only when the event comes from `fireOnInitialVisible`.

Otherwise it is always `false`.

### `movementDirection`

The direction describes the target's movement between measurements along the axis with the larger change.
A target moving up as the page scrolls down reports `up`. The other directions are `down`, `left` and `right`.
A root change or unchanged target position can yield `stationary`. The first measurement reports `unknown`.

### `position`

The target's position relative to the adjusted root, such as `inside`, `above` or `below`.
For the measured overlap, use `event.entry.intersectionRatio`. The library computes this entry and sets `entry.source` to `'geometry'`.

### `counts`

The number of emitted enter and leave events, including the current event.

## Final Notes

If a callback does not fire, check that the ref reaches an element and the intended root exists.
Then check the adjusted root bounds, the target dimensions and whether the target can reach the threshold.
If you expected an event immediately on mount, check `fireOnInitialVisible`.
