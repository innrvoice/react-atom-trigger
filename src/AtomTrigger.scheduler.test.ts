import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getNextSampleCause,
  registerSentinel,
  type SentinelRegistration,
} from './AtomTrigger.scheduler';
import { resolveSchedulerTarget } from './AtomTrigger.root';
import { resetObservationState } from './AtomTrigger.sampling';
import { finishDomTestRun, prepareDomTestRun, setNodeEnv, setRect } from './AtomTrigger.testUtils';
import { warningMessages } from './AtomTrigger.warnings';

function createRegistration(
  node: Element,
  overrides: Partial<SentinelRegistration> = {},
): SentinelRegistration {
  return {
    node,
    rootMargin: '0px',
    threshold: 0,
    once: false,
    oncePerDirection: false,
    fireOnInitialVisible: false,
    previousTriggerActive: undefined,
    previousRect: null,
    counts: {
      entered: 0,
      left: 0,
    },
    ...overrides,
  };
}

function installQueuedAnimationFrames() {
  const callbacks = new Map<number, FrameRequestCallback>();
  let nextFrameId = 0;

  const requestAnimationFrameSpy = vi.fn((callback: FrameRequestCallback) => {
    nextFrameId += 1;
    callbacks.set(nextFrameId, callback);
    return nextFrameId;
  });
  const cancelAnimationFrameSpy = vi.fn();

  vi.stubGlobal('requestAnimationFrame', requestAnimationFrameSpy);
  vi.stubGlobal('cancelAnimationFrame', cancelAnimationFrameSpy);

  return {
    requestAnimationFrameSpy,
    cancelAnimationFrameSpy,
    getFrameIds: () => Array.from(callbacks.keys()),
    runFrame: (frameId: number) => {
      callbacks.get(frameId)?.(performance.now());
      callbacks.delete(frameId);
    },
    runAllFrames: () => {
      for (const frameId of Array.from(callbacks.keys())) {
        callbacks.get(frameId)?.(performance.now());
        callbacks.delete(frameId);
      }
    },
  };
}

function installObserverMocks() {
  const resizeObservers: MockResizeObserver[] = [];
  const intersectionObservers: MockIntersectionObserver[] = [];

  class MockResizeObserver {
    callback: ResizeObserverCallback;
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
      resizeObservers.push(this);
    }
  }

  class MockIntersectionObserver {
    callback: IntersectionObserverCallback;
    options: IntersectionObserverInit;
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();

    constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit) {
      this.callback = callback;
      this.options = options;
      intersectionObservers.push(this);
    }
  }

  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

  return {
    resizeObservers,
    intersectionObservers,
  };
}

beforeEach(() => {
  prepareDomTestRun();
});

afterEach(() => {
  finishDomTestRun();
});

describe('AtomTrigger scheduler helpers', () => {
  it('resolves rootRef before root and falls back to the viewport', () => {
    const root = document.createElement('div');
    const rootFromRef = document.createElement('div');

    expect(resolveSchedulerTarget({ kind: 'rootRef', target: rootFromRef })).toBe(rootFromRef);
    expect(resolveSchedulerTarget({ kind: 'root', target: root })).toBe(root);
    expect(resolveSchedulerTarget({ kind: 'viewport' })).toBe(window);
  });

  it('pauses observation when an explicit root prop is unresolved', () => {
    expect(resolveSchedulerTarget({ kind: 'root', target: null })).toBeNull();
    expect(resolveSchedulerTarget({ kind: 'rootRef', target: null })).toBeNull();
  });

  it('warns and pauses observation when explicit roots are not real DOM elements', () => {
    setNodeEnv('development');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const pseudoRoot = { nodeType: 1 } as unknown as HTMLDivElement;

    expect(resolveSchedulerTarget({ kind: 'root', target: pseudoRoot })).toBeNull();
    expect(resolveSchedulerTarget({ kind: 'rootRef', target: pseudoRoot })).toBeNull();
    expect(warn).toHaveBeenCalledWith(warningMessages.invalidRoot);
    expect(warn).toHaveBeenCalledWith(warningMessages.invalidRootRef);
  });

  it('keeps invalid explicit root warnings out of non-development runtimes', () => {
    setNodeEnv('production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const pseudoRoot = { nodeType: 1 } as unknown as HTMLDivElement;

    expect(resolveSchedulerTarget({ kind: 'root', target: pseudoRoot })).toBeNull();
    expect(resolveSchedulerTarget({ kind: 'rootRef', target: pseudoRoot })).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('returns null when the runtime has no viewport target', () => {
    vi.stubGlobal('window', undefined);

    expect(resolveSchedulerTarget({ kind: 'viewport' })).toBeNull();

    vi.unstubAllGlobals();
  });

  it('clears the previous observation baseline without resetting trigger counts', () => {
    const registration = createRegistration(document.createElement('div'), {
      previousTriggerActive: true,
      previousRect: new DOMRect(0, 20, 10, 10),
      counts: {
        entered: 1,
        left: 1,
      },
    });

    resetObservationState(registration);

    expect(registration.previousTriggerActive).toBeUndefined();
    expect(registration.previousRect).toBeNull();
    expect(registration.counts).toEqual({ entered: 1, left: 1 });
  });

  it('attaches invalidation observers to a custom root and tears them down with the last sentinel', () => {
    const { resizeObservers, intersectionObservers } = installObserverMocks();
    const root = document.createElement('div');
    const node = document.createElement('div');

    setRect(root, () => new DOMRect(0, 0, 200, 200));
    setRect(node, () => new DOMRect(0, 260, 10, 10));

    const registration = createRegistration(node);
    const dispose = registerSentinel(root, registration);

    expect(resizeObservers).toHaveLength(1);
    expect(resizeObservers[0].observe).toHaveBeenCalledWith(root);
    expect(resizeObservers[0].observe).toHaveBeenCalledWith(node);

    expect(intersectionObservers).toHaveLength(1);
    expect(intersectionObservers[0].options.root).toBe(root);
    expect(intersectionObservers[0].observe).toHaveBeenCalledWith(node);

    dispose();

    expect(resizeObservers[0].unobserve).toHaveBeenCalledWith(node);
    expect(resizeObservers[0].disconnect).toHaveBeenCalledTimes(1);
    expect(intersectionObservers[0].unobserve).toHaveBeenCalledWith(node);
    expect(intersectionObservers[0].disconnect).toHaveBeenCalledTimes(1);
    expect(registration.unsubscribe).toBeUndefined();
  });

  it('uses viewport observers without trying to observe the window target directly', () => {
    const { resizeObservers, intersectionObservers } = installObserverMocks();
    const node = document.createElement('div');

    setRect(node, () => new DOMRect(0, 100, 10, 10));

    const dispose = registerSentinel(window, createRegistration(node));

    expect(resizeObservers).toHaveLength(1);
    expect(resizeObservers[0].observe).toHaveBeenCalledTimes(1);
    expect(resizeObservers[0].observe).toHaveBeenCalledWith(node);
    expect(resizeObservers[0].observe).not.toHaveBeenCalledWith(window);

    expect(intersectionObservers).toHaveLength(1);
    expect(intersectionObservers[0].options.root).toBeNull();

    dispose();
  });

  it('unobserves the original node when a registration mutates before dispose', () => {
    const { resizeObservers, intersectionObservers } = installObserverMocks();
    const root = document.createElement('div');
    const firstNode = document.createElement('div');
    const nextNode = document.createElement('div');

    setRect(root, () => new DOMRect(0, 0, 200, 200));
    setRect(firstNode, () => new DOMRect(0, 260, 10, 10));
    setRect(nextNode, () => new DOMRect(0, 120, 10, 10));

    const registration = createRegistration(firstNode);
    const dispose = registerSentinel(root, registration);

    registration.node = nextNode;
    dispose();

    expect(resizeObservers[0].observe.mock.calls[1]?.[0]).toBe(firstNode);
    expect(resizeObservers[0].unobserve.mock.calls[0]?.[0]).toBe(firstNode);
    expect(intersectionObservers[0].observe.mock.calls[0]?.[0]).toBe(firstNode);
    expect(intersectionObservers[0].unobserve.mock.calls[0]?.[0]).toBe(firstNode);
  });

  it('shares observers only across equivalent trigger settings and disconnects empty groups', () => {
    const { intersectionObservers } = installObserverMocks();
    const nodes = Array.from({ length: 4 }, () => document.createElement('div'));
    nodes.forEach(node => setRect(node, () => new DOMRect(0, 0, 10, 10)));
    const cleanup = nodes.map((node, i) =>
      registerSentinel(
        window,
        createRegistration(node, {
          rootMargin: i === 3 ? '12px' : '0px',
          threshold: i === 2 ? 0.75 : 0,
        }),
      ),
    );
    expect(intersectionObservers).toHaveLength(3);
    const [shared, threshold, margin] = intersectionObservers;
    expect(shared.observe).toHaveBeenCalledTimes(2);
    expect(threshold.options.threshold).toEqual([0, Number.EPSILON, 0.75]);
    expect(margin.options.rootMargin?.split(' ').map(parseFloat)).toEqual([12, 12, 12, 12]);
    cleanup[0]();
    expect(shared.disconnect).not.toHaveBeenCalled();
    cleanup[1]();
    expect(shared.disconnect).toHaveBeenCalledTimes(1);
    cleanup[2]();
    cleanup[3]();
    expect(margin.disconnect).toHaveBeenCalledTimes(1);
    expect(threshold.disconnect).toHaveBeenCalledTimes(1);
  });

  it('updates line thresholds on resize without re-observing on every sample', () => {
    const { intersectionObservers, resizeObservers } = installObserverMocks();
    const node = document.createElement('div');
    const root = document.createElement('div');
    let length = 40;
    setRect(node, () => new DOMRect(10, 10, 0, length));
    setRect(root, () => new DOMRect(0, 0, 200, 200));
    const dispose = registerSentinel(root, createRegistration(node, { threshold: 0.75 }));
    const margins = () =>
      intersectionObservers.map(io => io.options.rootMargin?.split(' ').map(parseFloat));
    expect(margins()).toEqual([
      [-1, -1, -1, 0],
      [-30, -1, -30, 0],
    ]);
    length = 160;
    resizeObservers[0].callback([], resizeObservers[0] as unknown as ResizeObserver);
    expect(margins().slice(2)).toEqual([
      [-1, -1, -1, 0],
      [-120, -1, 0, 0],
      [0, -1, -120, 0],
    ]);
    for (const io of intersectionObservers.slice(2)) {
      io.callback([], io as unknown as IntersectionObserver);
    }
    expect(intersectionObservers).toHaveLength(5);
    dispose();
    for (const io of intersectionObservers) expect(io.disconnect).toHaveBeenCalledTimes(1);
  });

  it('resolves percentages on the correct axis and renews only affected groups on root resize', () => {
    const { intersectionObservers, resizeObservers } = installObserverMocks();
    const root = document.createElement('div');
    let height = 200;
    setRect(root, () => new DOMRect(0, 0, 400, height));
    const node = document.createElement('div');
    setRect(node, () => new DOMRect(0, 0, 10, 10));
    const dispose = registerSentinel(root, createRegistration(node, { rootMargin: '-10% 5%' }));
    const disposeFixed = registerSentinel(root, createRegistration(document.createElement('div')));
    const margins = (index: number) =>
      intersectionObservers[index].options.rootMargin?.split(' ').map(parseFloat);
    expect(margins(0)).toEqual([-20, 20, -20, 20]);
    height = 300;
    resizeObservers[0].callback([], resizeObservers[0] as unknown as ResizeObserver);
    expect(intersectionObservers).toHaveLength(3);
    expect(intersectionObservers[0].disconnect).toHaveBeenCalledTimes(1);
    expect(intersectionObservers[1].disconnect).not.toHaveBeenCalled();
    expect(margins(2)).toEqual([-30, 20, -30, 20]);
    expect(intersectionObservers[2].observe).toHaveBeenCalledWith(node);
    dispose();
    expect(intersectionObservers[2].unobserve).toHaveBeenCalledWith(node);
    disposeFixed();
  });

  it('keeps observing a shared node until the last subscription using it ends', () => {
    const { intersectionObservers, resizeObservers } = installObserverMocks();
    const node = document.createElement('div');
    const a = registerSentinel(window, createRegistration(node));
    const b = registerSentinel(window, createRegistration(node));
    const c = registerSentinel(window, createRegistration(node, { threshold: 0.75 }));
    a();
    expect(intersectionObservers[0].unobserve).not.toHaveBeenCalled();
    b();
    expect(intersectionObservers[0].unobserve).toHaveBeenCalledTimes(1);
    expect(resizeObservers[0].unobserve).not.toHaveBeenCalled();
    c();
    expect(intersectionObservers[1].unobserve).toHaveBeenCalledTimes(1);
    expect(resizeObservers[0].unobserve).toHaveBeenCalledTimes(1);
  });

  it('accounts for the clipped root border and rechecks the final frame of a transition', () => {
    const { intersectionObservers } = installObserverMocks();
    const root = document.createElement('div');
    root.style.overflowX = root.style.overflowY = 'hidden';
    Object.defineProperties(root, {
      clientTop: { value: 10 },
      clientLeft: { value: 10 },
      clientWidth: { value: 180 },
      clientHeight: { value: 180 },
    });
    setRect(root, () => new DOMRect(0, 0, 200, 200));
    const node = document.createElement('div');
    const onEnter = vi.fn();
    let top = 201;
    setRect(node, () => new DOMRect(20, top, 40, 40));
    const dispose = registerSentinel(root, createRegistration(node, { threshold: 0.75, onEnter }));
    expect(intersectionObservers[0].options.rootMargin?.split(' ').map(parseFloat)).toEqual([
      10, 10, 10, 10,
    ]);
    top = 170;
    root.dispatchEvent(new Event('transitionend'));
    expect(onEnter).toHaveBeenCalledTimes(1);
    dispose();
  });

  it.each([
    ['clip', 'clip', 10, 1, [10, 0]],
    ['visible', 'clip', 10, 1, [10, 0]],
    ['clip', 'visible', 10, 1, [10, 0]],
    ['clip', 'clip', 0, 1, [0]],
    ['visible', 'visible', 10, 1, [10, 0]],
    ['hidden', 'hidden', 10, 1, [10, 0]],
    ['auto', 'auto', 10, 1, [10, 0]],
    ['clip', 'visible', 10, 2, [20, 40, 10]],
  ] as const)(
    'shares distinct margins for overflow %s %s, border %i, scale %i',
    (x, y, border, scale, expected) => {
      const { intersectionObservers } = installObserverMocks();
      const root = document.createElement('div');
      root.style.overflowX = x;
      root.style.overflowY = y;
      Object.defineProperties(root, {
        offsetWidth: { value: 200 },
        offsetHeight: { value: 200 },
        clientTop: { value: border },
        clientLeft: { value: border },
        clientWidth: { value: 200 - 2 * border },
        clientHeight: { value: 200 - 2 * border },
      });
      setRect(root, () => new DOMRect(0, 0, 200 * scale, 200 * scale));
      const subscribe = () => {
        const node = document.createElement('div');
        setRect(node, () => new DOMRect(30, 30, 40, 40));
        return registerSentinel(
          root,
          createRegistration(node, { threshold: 0.75, rootMargin: scale === 2 ? '20px' : '0px' }),
        );
      };
      const a = subscribe();
      const b = subscribe();
      try {
        expect(
          intersectionObservers.map(({ options }) =>
            options.rootMargin?.split(' ').map(parseFloat),
          ),
        ).toEqual(expected.map(margin => [margin, margin, margin, margin]));
        a();
        for (const observer of intersectionObservers) {
          expect(observer.observe).toHaveBeenCalledTimes(2);
          expect(observer.disconnect).not.toHaveBeenCalled();
        }
      } finally {
        a();
        b();
      }
      for (const observer of intersectionObservers) {
        expect(observer.disconnect).toHaveBeenCalledTimes(1);
      }
    },
  );

  it('ignores paint-only transitions while rechecking geometry after a transform', () => {
    const node = document.createElement('div');
    const rect = vi.fn(() => new DOMRect(0, 0, 20, 20));
    setRect(node, rect);
    const dispose = registerSentinel(window, createRegistration(node));
    try {
      rect.mockClear();
      for (const propertyName of ['opacity', 'color', 'background-color']) {
        window.dispatchEvent(Object.assign(new Event('transitionend'), { propertyName }));
      }
      expect(rect).not.toHaveBeenCalled();
      window.dispatchEvent(
        Object.assign(new Event('transitioncancel'), { propertyName: 'transform' }),
      );
      expect(rect).toHaveBeenCalledTimes(1);
    } finally {
      dispose();
    }
  });

  it('converts scaled root margins per axis while sampling scroll in viewport pixels', () => {
    const { intersectionObservers } = installObserverMocks();
    const root = document.createElement('div');
    root.style.overflowX = root.style.overflowY = 'hidden';
    Object.defineProperties(root, {
      offsetWidth: { value: 200 },
      offsetHeight: { value: 200 },
      clientTop: { value: 10 },
      clientLeft: { value: 10 },
      clientWidth: { value: 180 },
      clientHeight: { value: 180 },
    });
    setRect(root, () => new DOMRect(0, 0, 250, 160));
    const node = document.createElement('div');
    let top = 150;
    setRect(node, () => new DOMRect(50, top, 50, 32));
    const onEvent = vi.fn();
    const dispose = registerSentinel(
      root,
      createRegistration(node, { rootMargin: '8px 10% -10% -25px', threshold: 0.75, onEvent }),
    );
    top = 120;
    fireEvent.scroll(root);
    for (const observer of intersectionObservers) {
      observer.callback([], observer as unknown as IntersectionObserver);
    }
    top = 144;
    fireEvent.scroll(root);
    dispose();
    expect(
      intersectionObservers.map(({ options }) => options.rootMargin?.split(' ').map(parseFloat)),
    ).toEqual([
      [20, 30, -10, -10],
      [16, 37.5, -8, -12.5],
      [10, 20, -20, -20],
      [8, 25, -16, -25],
    ]);
    for (const observer of intersectionObservers) {
      expect(observer.unobserve).toHaveBeenCalledWith(node);
      expect(observer.disconnect).toHaveBeenCalledTimes(1);
    }
    expect(
      onEvent.mock.calls.map(([event]) => [event.type, event.entry.intersectionRatio]),
    ).toEqual([
      ['enter', 0.75],
      ['leave', 0],
    ]);
  });

  it('handles a percentage root that changes size before the first frame', () => {
    const { intersectionObservers } = installObserverMocks();
    const { runAllFrames } = installQueuedAnimationFrames();
    const root = document.createElement('div');
    let height = 200;
    setRect(root, () => new DOMRect(0, 0, 400, height));
    const node = document.createElement('div');
    const dispose = registerSentinel(root, createRegistration(node, { rootMargin: '-10%' }));
    height = 300;
    runAllFrames();
    expect(intersectionObservers).toHaveLength(1);
    expect(parseFloat(intersectionObservers[0].options.rootMargin!)).toBe(-30);
    dispose();
  });

  it('does not reschedule idle work or sample after the final target leaves', () => {
    const { intersectionObservers } = installObserverMocks();
    const { runAllFrames, getFrameIds, requestAnimationFrameSpy } = installQueuedAnimationFrames();
    const dispose = registerSentinel(window, createRegistration(document.createElement('div')));
    runAllFrames();
    const observer = intersectionObservers[0];
    const notify = () => observer.callback([], observer as unknown as IntersectionObserver);
    expect(getFrameIds()).toHaveLength(0);
    dispose();
    notify();
    expect(requestAnimationFrameSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps scroll-driven observation working without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);

    const root = document.createElement('div');
    const node = document.createElement('div');
    const onEnter = vi.fn();
    let top = 260;

    setRect(root, () => new DOMRect(0, 0, 200, 200));
    setRect(node, () => new DOMRect(0, top, 10, 10));

    const dispose = registerSentinel(
      root,
      createRegistration(node, {
        onEnter,
      }),
    );

    top = 120;
    fireEvent.scroll(root);

    expect(onEnter).toHaveBeenCalledTimes(1);

    dispose();
  });

  it('keeps scroll-driven observation working without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);

    const root = document.createElement('div');
    const node = document.createElement('div');
    const onEnter = vi.fn();
    let top = 260;

    setRect(root, () => new DOMRect(0, 0, 200, 200));
    setRect(node, () => new DOMRect(0, top, 10, 10));

    const dispose = registerSentinel(
      root,
      createRegistration(node, {
        onEnter,
      }),
    );

    top = 120;
    fireEvent.scroll(root);

    expect(onEnter).toHaveBeenCalledTimes(1);

    dispose();
  });

  it('coalesces repeated invalidation signals into a single animation frame', () => {
    const { requestAnimationFrameSpy, runAllFrames } = installQueuedAnimationFrames();
    const onEnter = vi.fn();
    const node = document.createElement('div');

    setRect(node, () => new DOMRect(0, 100, 10, 10));

    const dispose = registerSentinel(
      window,
      createRegistration(node, {
        fireOnInitialVisible: true,
        onEnter,
      }),
    );

    fireEvent.resize(window);
    fireEvent.scroll(window);

    expect(requestAnimationFrameSpy).toHaveBeenCalledTimes(1);

    runAllFrames();

    expect(onEnter).toHaveBeenCalledTimes(1);

    dispose();
  });

  it('keeps the strongest queued sample cause for the next animation frame', () => {
    expect(getNextSampleCause('geometry-change', 'root-change')).toBe('root-change');
    expect(getNextSampleCause('root-change', 'scroll')).toBe('scroll');
    expect(getNextSampleCause('scroll', 'geometry-change')).toBe('scroll');
  });

  it('ignores a late animation frame after the last sentinel is disposed', () => {
    const { getFrameIds, runFrame } = installQueuedAnimationFrames();
    const onEnter = vi.fn();
    const node = document.createElement('div');

    setRect(node, () => new DOMRect(0, 100, 10, 10));

    const dispose = registerSentinel(
      window,
      createRegistration(node, {
        fireOnInitialVisible: true,
        onEnter,
      }),
    );
    const [frameId] = getFrameIds();

    dispose();

    runFrame(frameId);

    expect(onEnter).not.toHaveBeenCalled();
  });

  it('keeps a completed once registration silent when it is registered again', () => {
    const onEnter = vi.fn();
    const node = document.createElement('div');

    setRect(node, () => new DOMRect(0, 100, 10, 10));

    const dispose = registerSentinel(
      window,
      createRegistration(node, {
        once: true,
        fireOnInitialVisible: true,
        counts: {
          entered: 1,
          left: 0,
        },
        onEnter,
      }),
    );

    expect(onEnter).not.toHaveBeenCalled();

    dispose();
  });

  it('does not repeat the same direction for oncePerDirection registrations', () => {
    const repeatedEnter = vi.fn();
    const enterNode = document.createElement('div');

    setRect(enterNode, () => new DOMRect(0, 100, 10, 10));

    const disposeEnter = registerSentinel(
      window,
      createRegistration(enterNode, {
        oncePerDirection: true,
        fireOnInitialVisible: true,
        counts: {
          entered: 1,
          left: 0,
        },
        onEnter: repeatedEnter,
      }),
    );

    expect(repeatedEnter).not.toHaveBeenCalled();

    disposeEnter();

    const repeatedLeave = vi.fn();
    const leaveNode = document.createElement('div');

    setRect(leaveNode, () => new DOMRect(0, 900, 10, 10));

    const disposeLeave = registerSentinel(
      window,
      createRegistration(leaveNode, {
        oncePerDirection: true,
        previousTriggerActive: true,
        previousRect: new DOMRect(0, 100, 10, 10),
        counts: {
          entered: 1,
          left: 1,
        },
        onLeave: repeatedLeave,
      }),
    );

    expect(repeatedLeave).not.toHaveBeenCalled();

    disposeLeave();
  });
});
