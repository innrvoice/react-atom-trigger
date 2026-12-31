import type { SentinelRegistration } from './AtomTrigger.scheduler';

type Group = {
  key: string;
  observers: IntersectionObserver[];
  targets: Map<Element, number>;
};

type Subscription = {
  node: Element;
  group: Group;
  zeroWidth: boolean;
  zeroHeight: boolean;
  lineLength: number;
};

// The native intersection ratio for a zero-area line is binary. Observe
// positive overlap for leave and the required overlap for entry separately.
function lineInsets(length: number, span: number, threshold: number) {
  // A scaled 37px line can measure 37.000004 local pixels.
  const depth = Number((length * threshold).toFixed(4));
  const offsets = [[1, 1]];
  if (depth > 1 && depth <= span) {
    if (2 * depth <= span) offsets.push([depth, depth]);
    // Two large insets would invert the root. Watch each end separately.
    else offsets.push([depth, 0], [0, depth]);
  }
  return offsets;
}

// A single broad observer misses layout shifts that stay inside its oversized
// area. Share wake-ups for equal effective margins and entry thresholds instead.
// Only the geometry sampler decides whether a callback should fire.
export function createIntersectionTracker(root: Element | null, notify: () => void) {
  const groups = new Map<string, Group>();
  const subscriptions = new Map<SentinelRegistration, Subscription>();
  let inset = [0, 0, 0, 0];
  let usesClip = false;
  let scaleX = 1;
  let scaleY = 1;

  function measureRoot(bounds: DOMRectReadOnly) {
    if (!root || typeof IntersectionObserver === 'undefined') return;
    // Client metrics precede transforms, but the sampler uses viewport pixels.
    // offsetWidth/Height round to whole pixels even for an unscaled box.
    const width = (root instanceof HTMLElement && root.offsetWidth) || bounds.width;
    const height = (root instanceof HTMLElement && root.offsetHeight) || bounds.height;
    scaleX = bounds.width && Math.abs(bounds.width - width) > 0.5 ? bounds.width / width : 1;
    scaleY = bounds.height && Math.abs(bounds.height - height) > 0.5 ? bounds.height / height : 1;
    // A scrolling root's native intersection area excludes borders and scrollbars.
    // AtomTrigger measures the outer rectangle, so compensate in the wake-up signal.
    const style = getComputedStyle(root);
    usesClip = style.overflowX === 'clip' || style.overflowY === 'clip';
    if (
      (style.overflowX === 'visible' && style.overflowY === 'visible') ||
      !root.clientWidth ||
      !root.clientHeight
    ) {
      inset = [0, 0, 0, 0];
      return;
    }
    inset = [
      root.clientTop,
      width - root.clientLeft - root.clientWidth,
      height - root.clientTop - root.clientHeight,
      root.clientLeft,
    ];
  }

  function remove(registration: SentinelRegistration) {
    const sub = subscriptions.get(registration);
    if (!sub) return;
    subscriptions.delete(registration);
    const { group, node } = sub;
    const remaining = group.targets.get(node)! - 1;
    if (remaining) {
      group.targets.set(node, remaining);
      return;
    }
    group.targets.delete(node);
    for (const observer of group.observers) observer.unobserve(node);
    if (!group.targets.size) {
      for (const observer of group.observers) observer.disconnect();
      groups.delete(group.key);
    }
  }

  function watch(
    registration: SentinelRegistration,
    rect: DOMRectReadOnly,
    base: DOMRectReadOnly,
    bounds: DOMRectReadOnly,
    refresh: boolean,
  ) {
    if (typeof IntersectionObserver === 'undefined') return;
    const current = subscriptions.get(registration);
    const zeroWidth = rect.width === 0;
    const zeroHeight = rect.height === 0;
    const lineLength = zeroWidth || zeroHeight ? rect.width + rect.height : 0;
    if (
      !refresh &&
      current &&
      current.zeroWidth === zeroWidth &&
      current.zeroHeight === zeroHeight &&
      current.lineLength === lineLength
    )
      return;

    const { node, threshold } = registration;
    // Edge contact counts for native zero-area targets. The sampler expands
    // a zero dimension forward by one pixel, so trim only its far edge.
    let offsets = [[0, Number(zeroWidth), Number(zeroHeight), 0]];
    if (zeroWidth && !zeroHeight) {
      offsets = lineInsets(rect.height / scaleY, bounds.height / scaleY, threshold).map(
        ([top, bottom]) => [top, 1, bottom, 0],
      );
    } else if (zeroHeight && !zeroWidth) {
      offsets = lineInsets(rect.width / scaleX, bounds.width / scaleX, threshold).map(
        ([left, right]) => [0, right, 1, left],
      );
    }
    const distances = [
      (base.top - bounds.top) / scaleY,
      (bounds.right - base.right) / scaleX,
      (bounds.bottom - base.bottom) / scaleY,
      (base.left - bounds.left) / scaleX,
    ];
    const margins: string[] = [];
    const addMargin = (offset: number[], x: number, y: number, compensate = true) => {
      const margin = distances
        .map((value, i) => {
          const px = (value + (compensate ? inset[i] : 0) - offset[i]) * (i % 2 === 0 ? y : x);
          return Number.isFinite(px) && Math.abs(px) < 1e21 ? px.toFixed(6) + 'px' : '0px';
        })
        .join(' ');
      if (!margins.includes(margin)) margins.push(margin);
    };
    // Browsers apply native margins either before or after a transform.
    // Watch both edges only when they differ. Both queue the same geometry sample.
    const scaled = scaleX !== 1 || scaleY !== 1;
    for (const offset of offsets) {
      addMargin(offset, 1, 1);
      if (scaled) addMargin(offset, scaleX, scaleY);
      // With overflow: clip on either axis, some engines use the border box.
      if (usesClip && inset.some(Boolean)) {
        addMargin(offset, 1, 1, false);
        if (scaled) addMargin(offset, scaleX, scaleY, false);
      }
    }
    const key = threshold + ':' + margins.join(':');
    if (current?.group.key === key) {
      current.lineLength = lineLength;
      return;
    }
    remove(registration);
    let group = groups.get(key);
    if (!group) {
      const observers = margins.map(
        rootMargin =>
          new IntersectionObserver(() => notify(), {
            // The implicit root clips positive margins to the embedding frame.
            root: root ?? (window.top === window ? null : document),
            rootMargin,
            // Fire a measurement when positive overlap becomes edge contact.
            threshold: threshold > 0 ? [0, Number.EPSILON, threshold] : [0, Number.EPSILON],
          }),
      );
      group = { key, observers, targets: new Map() };
      groups.set(key, group);
    }
    const count = group.targets.get(node) ?? 0;
    if (!count) {
      for (const observer of group.observers) observer.observe(node);
    }
    group.targets.set(node, count + 1);
    subscriptions.set(registration, { node, group, zeroWidth, zeroHeight, lineLength });
  }

  return { watch, remove, measureRoot };
}
