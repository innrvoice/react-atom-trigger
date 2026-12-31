import type { SentinelRegistration } from './AtomTrigger.scheduler';

type Group = {
  key: string;
  observer: IntersectionObserver;
  targets: Map<Element, number>;
};

type Subscription = {
  node: Element;
  group: Group;
  zeroWidth: boolean;
  zeroHeight: boolean;
};

// A single broad observer misses layout shifts that stay inside its oversized
// area. Share wake-ups for equal effective margins and entry thresholds instead.
// Only the geometry sampler decides whether a callback should fire.
export function createIntersectionTracker(root: Element | null, notify: () => void) {
  const groups = new Map<string, Group>();
  const subscriptions = new Map<SentinelRegistration, Subscription>();
  let inset = [0, 0, 0, 0];

  function measureRoot(bounds: DOMRectReadOnly) {
    if (!root || typeof IntersectionObserver === 'undefined') return;
    // A clipping root's native intersection area excludes borders and scrollbars.
    // AtomTrigger measures the outer rectangle, so compensate in the wake-up signal.
    const style = getComputedStyle(root);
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
      bounds.width - root.clientLeft - root.clientWidth,
      bounds.height - root.clientTop - root.clientHeight,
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
    group.observer.unobserve(node);
    if (!group.targets.size) {
      group.observer.disconnect();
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
    if (!refresh && current && current.zeroWidth === zeroWidth && current.zeroHeight === zeroHeight)
      return;

    // Use resolved pixel distances (including axis-specific percentages).
    // Native zero-area targets include edge contact, while our synthetic 1px
    // marker is outside when its origin reaches the right or bottom edge.
    const distances = [
      base.top - bounds.top,
      bounds.right - base.right - Number(zeroWidth),
      bounds.bottom - base.bottom - Number(zeroHeight),
      base.left - bounds.left,
    ];
    const rootMargin = distances
      .map((value, i) => {
        const px = value + inset[i];
        return Number.isFinite(px) && Math.abs(px) < 1e21 ? px.toFixed(6) + 'px' : '0px';
      })
      .join(' ');
    const { node, threshold } = registration;
    const key = threshold + ':' + rootMargin;
    if (current?.group.key === key) return;
    remove(registration);
    let group = groups.get(key);
    if (!group) {
      const observer = new IntersectionObserver(() => notify(), {
        // The implicit root clips positive margins to the embedding frame.
        root: root ?? (window.top === window ? null : document),
        rootMargin,
        // Fire a measurement when positive overlap becomes edge contact.
        threshold: threshold > 0 ? [0, Number.EPSILON, threshold] : [0, Number.EPSILON],
      });
      group = { key, observer, targets: new Map() };
      groups.set(key, group);
    }
    const count = group.targets.get(node) ?? 0;
    if (!count) group.observer.observe(node);
    group.targets.set(node, count + 1);
    subscriptions.set(registration, { node, group, zeroWidth, zeroHeight });
  }

  return { watch, remove, measureRoot };
}
