import type { AtomTriggerEvent, TriggerCounts } from './AtomTrigger.types';
import { isWindowLike } from './AtomTrigger.runtime';
import { type SchedulerTarget } from './AtomTrigger.root';
import { getEffectiveRootBounds } from './AtomTrigger.geometry';
import { createIntersectionTracker } from './AtomTrigger.intersections';
import { sampleRegistration } from './AtomTrigger.sampling';

export type SampleCause = 'geometry-change' | 'root-change' | 'scroll';

export type SentinelRegistration = {
  node: Element;
  rootMargin: string;
  threshold: number;
  once: boolean;
  oncePerDirection: boolean;
  fireOnInitialVisible: boolean;
  unsubscribe?: () => void;
  onEnter?: (event: AtomTriggerEvent) => void;
  onLeave?: (event: AtomTriggerEvent) => void;
  onEvent?: (event: AtomTriggerEvent) => void;
  previousTriggerActive?: boolean;
  previousRect: DOMRectReadOnly | null;
  counts: TriggerCounts;
};

type RootScheduler = {
  registrations: Set<SentinelRegistration>;
  rafId: number;
  pendingSampleCause: SampleCause | null;
  previousBaseRootBounds: DOMRectReadOnly | null;
  resizeObserver: ResizeObserver | null;
  resizeTargets: Map<Element, number>;
  intersections: ReturnType<typeof createIntersectionTracker>;
  queueSample: (cause?: SampleCause) => void;
  cleanup: () => void;
};

type RootSchedulerState = Omit<RootScheduler, 'queueSample' | 'cleanup' | 'intersections'>;

const rootSchedulers = new WeakMap<SchedulerTarget, RootScheduler>();

function createViewportRootBounds(): DOMRectReadOnly {
  return new DOMRect(0, 0, window.innerWidth, window.innerHeight);
}

function isWindowTarget(target: SchedulerTarget): target is Window {
  return target === window || isWindowLike(target);
}

export function getNextSampleCause(
  current: SampleCause | null,
  incoming: SampleCause,
): SampleCause {
  if (current === null) {
    return incoming;
  }

  if (current === 'geometry-change' && incoming !== 'geometry-change') {
    return incoming;
  }

  if (current === 'root-change' && incoming === 'scroll') {
    return incoming;
  }

  return current;
}

function createRootScheduler(target: SchedulerTarget): RootScheduler {
  const scheduler: RootSchedulerState = {
    registrations: new Set<SentinelRegistration>(),
    rafId: 0,
    pendingSampleCause: null,
    previousBaseRootBounds: null,
    resizeObserver: null,
    resizeTargets: new Map(),
  };

  const flushSamples = () => {
    scheduler.rafId = 0;

    if (scheduler.registrations.size === 0) {
      scheduler.pendingSampleCause = null;
      return;
    }

    const sampleCause = scheduler.pendingSampleCause ?? 'geometry-change';
    scheduler.pendingSampleCause = null;
    const baseRootBounds = isWindowTarget(target)
      ? createViewportRootBounds()
      : target.getBoundingClientRect();
    const rootBoundsChanged =
      scheduler.previousBaseRootBounds !== null &&
      (scheduler.previousBaseRootBounds.top !== baseRootBounds.top ||
        scheduler.previousBaseRootBounds.left !== baseRootBounds.left ||
        scheduler.previousBaseRootBounds.width !== baseRootBounds.width ||
        scheduler.previousBaseRootBounds.height !== baseRootBounds.height);

    const refresh =
      !scheduler.previousBaseRootBounds || rootBoundsChanged || sampleCause === 'root-change';
    if (refresh) intersections.measureRoot(baseRootBounds);
    for (const registration of scheduler.registrations) {
      const rect = registration.node.getBoundingClientRect();
      const bounds = getEffectiveRootBounds(baseRootBounds, registration.rootMargin);
      intersections.watch(registration, rect, baseRootBounds, bounds, refresh);
      sampleRegistration(registration, rect, bounds, sampleCause, rootBoundsChanged);
    }

    scheduler.previousBaseRootBounds = new DOMRect(
      baseRootBounds.left,
      baseRootBounds.top,
      baseRootBounds.width,
      baseRootBounds.height,
    );
  };

  const queueSample = (cause: SampleCause = 'geometry-change') => {
    if (!scheduler.registrations.size) return;
    scheduler.pendingSampleCause = getNextSampleCause(scheduler.pendingSampleCause, cause);

    if (scheduler.rafId !== 0) {
      return;
    }

    scheduler.rafId = window.requestAnimationFrame(() => {
      scheduler.rafId = 0;
      flushSamples();
    });
  };

  const handleScroll = () => {
    queueSample('scroll');
  };
  const handleRootChange = () => {
    queueSample('root-change');
  };

  // A zero-area marker can pass the native boundary by a fraction of a pixel
  // before a CSS transition settles on our exact geometry boundary.
  const settleEvents = ['transitionend', 'transitioncancel', 'animationend', 'animationcancel'];
  const handleSettledLayout = (event: Event) => {
    // Hover fades anywhere in the root must not remeasure every registration.
    if ('propertyName' in event) {
      const property = event.propertyName;
      if (property === 'opacity' || property === 'color' || property === 'background-color') return;
    }
    queueSample('geometry-change');
  };
  for (const name of settleEvents) target.addEventListener(name, handleSettledLayout, true);

  target.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('resize', handleRootChange);

  if (typeof ResizeObserver !== 'undefined') {
    scheduler.resizeObserver = new ResizeObserver(handleRootChange);

    if (!isWindowTarget(target)) {
      scheduler.resizeObserver.observe(target);
    }
  }

  const intersections = createIntersectionTracker(
    isWindowTarget(target) ? null : target,
    queueSample,
  );

  const cleanup = () => {
    if (scheduler.rafId !== 0) {
      cancelAnimationFrame(scheduler.rafId);
      scheduler.rafId = 0;
    }

    for (const name of settleEvents) target.removeEventListener(name, handleSettledLayout, true);
    target.removeEventListener('scroll', handleScroll);
    window.removeEventListener('resize', handleRootChange);
    scheduler.resizeObserver?.disconnect();
    scheduler.pendingSampleCause = null;
    scheduler.previousBaseRootBounds = null;
  };

  return Object.assign(scheduler, { queueSample, intersections, cleanup });
}

function getOrCreateRootScheduler(target: SchedulerTarget): RootScheduler {
  const existing = rootSchedulers.get(target);
  if (existing) {
    return existing;
  }

  const created = createRootScheduler(target);
  rootSchedulers.set(target, created);
  return created;
}

export function registerSentinel(
  target: SchedulerTarget,
  registration: SentinelRegistration,
): () => void {
  const scheduler = getOrCreateRootScheduler(target);
  let isDisposed = false;
  const observedNode = registration.node;

  scheduler.registrations.add(registration);
  const watchers = scheduler.resizeTargets.get(observedNode) ?? 0;
  if (!watchers) scheduler.resizeObserver?.observe(observedNode);
  scheduler.resizeTargets.set(observedNode, watchers + 1);

  const dispose = () => {
    if (isDisposed) {
      return;
    }

    isDisposed = true;
    scheduler.registrations.delete(registration);
    const remaining = scheduler.resizeTargets.get(observedNode)! - 1;
    if (remaining) {
      scheduler.resizeTargets.set(observedNode, remaining);
    } else {
      scheduler.resizeTargets.delete(observedNode);
      scheduler.resizeObserver?.unobserve(observedNode);
    }
    scheduler.intersections.remove(registration);
    registration.unsubscribe = undefined;

    if (scheduler.registrations.size === 0) {
      scheduler.cleanup();
      rootSchedulers.delete(target);
    }
  };

  registration.unsubscribe = dispose;
  scheduler.queueSample();

  return dispose;
}
