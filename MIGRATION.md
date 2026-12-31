# Upgrading to AtomTrigger v2.1

AtomTrigger v2 measures the target and root internally. Remove the v1 scroll state and dimensions and pass callbacks instead.
Examples marked **v1.x** show the old API for comparison only. Use the **v2.x** examples with the current package.

## Before you start

The package declares `engines.node >=22.13.0` and supports React 16.8 through 19.x. Your package manager's settings determine how it handles older Node.js versions.

Check the [entry and exit rules](https://atomtrigger.visiofutura.com/docs#docs-threshold) in your application.
For a child element, `threshold={0.75}` activates it when at least 75% of its area is inside the adjusted root.
It remains active until the overlap reaches zero. The first measurement is silent unless you enable `fireOnInitialVisible`.
An initial enter has `event.isInitial === true` and counts toward `once` and `oncePerDirection`.

Scroll, resize and browser observer notifications can trigger measurements. A target can cross and return between checks.
Do not rely on a callback for every layout change.

## From v2.0 to v2.1

Remove imports of `useScrollPosition`, `useViewportSize`, `ListenerOptions`, `ScrollPosition`, `UseScrollPositionOptions` and `ViewportSize`.
AtomTrigger handles observation internally. If another part of your app reads scroll coordinates or viewport dimensions, provide those hooks and types there.

## From v1 to v2

### Quick prop map

| v1.x                 | v2.x                                      |
| -------------------- | ----------------------------------------- |
| `callback`           | `onEnter`, `onLeave` or `onEvent`         |
| `behavior="enter"`   | `onEnter`                                 |
| `behavior="leave"`   | `onLeave`                                 |
| `behavior="default"` | `onEvent` or both `onEnter` and `onLeave` |
| `triggerOnce`        | `once` or `oncePerDirection`              |
| `scrollEvent`        | removed                                   |
| `dimensions`         | removed                                   |
| `offset`             | `rootMargin`                              |
| `getDebugInfo`       | read data from `AtomTriggerEvent`         |
| `IAtomTriggerProps`  | `AtomTriggerProps`                        |

### Hook and type changes

Remove v1 helper imports. Replace code that used the v1 component's `ScrollEvent`, `Dimensions` and `DebugInfo` types with the fields you need from `AtomTriggerEvent`.

| v1.x                                   | v2.1.x                                    |
| -------------------------------------- | ----------------------------------------- |
| `useWindowScroll`                      | removed, use your app's own scroll hook   |
| `useContainerScroll({ containerRef })` | removed, use your app's own scroll hook   |
| `useWindowDimensions`                  | removed, use your app's own viewport hook |
| `Options`                              | removed                                   |
| `log`                                  | removed                                   |

## Common upgrades

### 1. Simple enter trigger

#### v1.x

```tsx
import React from 'react';
import { AtomTrigger, useWindowDimensions, useWindowScroll } from 'react-atom-trigger';

export function HeroAnimationTrigger() {
  const scrollEvent = useWindowScroll();
  const dimensions = useWindowDimensions();

  return (
    <AtomTrigger
      behavior="enter"
      callback={() => {
        console.log('start animation');
      }}
      scrollEvent={scrollEvent}
      dimensions={dimensions}
    />
  );
}
```

#### v2.x

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function HeroAnimationTrigger() {
  return <AtomTrigger onEnter={() => console.log('start animation')} />;
}
```

### 2. Enter and leave in one place

#### v1.x

```tsx
<AtomTrigger
  behavior="default"
  callback={() => {
    console.log('visibility changed');
  }}
  scrollEvent={scrollEvent}
  dimensions={dimensions}
/>
```

#### v2.x

```tsx
<AtomTrigger
  onEvent={event => {
    console.log(event.type, event.position, event.counts);
  }}
/>
```

### 3. Custom scroll container

#### v1.x

```tsx
import React from 'react';
import { AtomTrigger, useContainerScroll } from 'react-atom-trigger';

export function ContainerExample() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const scrollEvent = useContainerScroll({ containerRef });

  return (
    <div ref={containerRef} style={{ height: 320, overflowY: 'auto' }}>
      <div style={{ height: 600 }} />
      <AtomTrigger
        behavior="enter"
        callback={() => {
          console.log('entered container viewport');
        }}
        scrollEvent={scrollEvent}
        dimensions={{ width: 320, height: 320 }}
      />
      <div style={{ height: 600 }} />
    </div>
  );
}
```

#### v2.x

```tsx
import React from 'react';
import { AtomTrigger } from 'react-atom-trigger';

export function ContainerExample() {
  const containerRef = React.useRef<HTMLDivElement>(null);

  return (
    <div ref={containerRef} style={{ height: 320, overflowY: 'auto' }}>
      <div style={{ height: 600 }} />
      <AtomTrigger
        rootRef={containerRef}
        onEnter={() => {
          console.log('entered container viewport');
        }}
      />
      <div style={{ height: 600 }} />
    </div>
  );
}
```

Pass `rootRef` for a container rendered in JSX, or `root` if you already have a DOM element.
If both are supplied, `rootRef` wins. An explicit `root={null}` or an unresolved ref pauses observation.
Omit both props to track the window viewport.

### 4. `offset` to `rootMargin`

For a 100 px fixed header, exclude the top 100 px of the visible area.
Check the sign when translating a v1 inset to a v2 margin.

#### v1.x

Historical prop fragment with a top inset of 100 px.

```tsx
<AtomTrigger offset={[100, 0, 0, 0]} />
```

#### v2.x

A negative top margin shrinks the trigger zone. The pixel tuple accepts a
`readonly [number, number, number, number]` in top, right, bottom, left order.

```tsx
<AtomTrigger rootMargin={[-100, 0, 0, 0]} onEvent={event => console.log(event.type)} />
```

Equivalent string form:

```tsx
<AtomTrigger rootMargin="-100px 0px 0px 0px" onEvent={event => console.log(event.type)} />
```

Scroll the marker behind the header and back. The effective top boundary should line up with the bottom of the header.
See [rootMargin](https://atomtrigger.visiofutura.com/docs#docs-rootmargin) for other offsets.

### 5. Replacing `getDebugInfo`

#### v1.x

```tsx
<AtomTrigger
  callback={handleTrigger}
  getDebugInfo={info => {
    console.log(info.trigger, info.timesTriggered);
  }}
  scrollEvent={scrollEvent}
  dimensions={dimensions}
/>
```

#### v2.x

```tsx
<AtomTrigger
  onEvent={event => {
    console.log(event.type);
    console.log(event.counts);
    console.log(event.position);
    console.log(event.movementDirection);
    console.log(event.entry.intersectionRatio);
  }}
/>
```

## Final check

Your migration is probably done when all of these are true:

1. No `AtomTrigger` still passes `scrollEvent`, `dimensions`, `behavior`, `callback`, `getDebugInfo`, `triggerOnce` or `offset`.
2. Trigger handlers now use `onEnter`, `onLeave` and/or `onEvent`.
3. Custom containers use `root` or `rootRef`.
4. Old helper hook imports were removed or replaced with hooks from your own codebase.
5. You checked the target in the browser at the entry threshold and at full exit, including any fixed headers.
6. If you wrap a custom component, its ref reaches a real DOM element. Use `React.forwardRef` through React 18 or pass the `ref` prop through in React 19.

## Switching from react-waypoint

Use this checklist if your starting point is Waypoint. The v1 prop map above only applies to earlier versions of AtomTrigger.

- Choose the root explicitly. Omit both root props for the viewport, or pass the scroll container to `rootRef` or `root`.
- Enable `fireOnInitialVisible` if you expect `onEnter` when an element starts in view.
- Adapt `onEnter` and `onLeave` handlers to the [AtomTrigger event fields](https://atomtrigger.visiofutura.com/docs#docs-event-payload). Use `event.position` for the target's position and `event.entry.intersectionRatio` for the overlap ratio.
- Test fast scrolling and layout changes in your app. The component only emits transitions it measures.
