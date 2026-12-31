import React from 'react';
import type { AtomTriggerProps } from '../../index';
import { AtomTrigger } from '../../index';
import {
  getEffectiveRootBounds,
  getIntersectionRatio,
  getIntersectionRect,
} from '../../AtomTrigger.geometry';
import { EventLogPanel } from './EventLogPanel';
import { demoScrollContainerStyle, useDemoEvents } from './DemoLayoutShared';

export type ChildModeDemoProps = {
  rootMargin?: string;
  threshold?: number;
} & Pick<
  AtomTriggerProps,
  'once' | 'oncePerDirection' | 'fireOnInitialVisible' | 'onEnter' | 'onLeave' | 'onEvent'
>;

const childCardStyle: React.CSSProperties = {
  border: '1px solid #8b5cf6',
  minHeight: 200,
  padding: 20,
  background:
    'linear-gradient(135deg, rgba(76, 29, 149, 0.22), rgba(124, 58, 237, 0.18) 55%, rgba(255, 255, 255, 0.96))',
  boxShadow: '0 18px 40px rgba(76, 29, 149, 0.18)',
  color: '#2e1065',
};

function ChildThresholdMeter({ threshold }: { threshold: number }) {
  if (threshold <= 0) {
    return null;
  }

  return (
    <div style={{ marginTop: 16 }}>
      <p style={{ margin: 0, color: '#6d28d9', fontSize: 13 }}>
        Enter requires at least {Math.round(threshold * 100)}% of this card’s area in view. Leave
        requires zero overlap.
      </p>
    </div>
  );
}

export function ChildModeDemo({
  rootMargin = '0px',
  threshold = 0,
  once = false,
  oncePerDirection = false,
  fireOnInitialVisible = false,
  onEnter,
  onLeave,
  onEvent,
}: ChildModeDemoProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const cardRef = React.useRef<HTMLElement>(null);
  const [ratio, setRatio] = React.useState(0);
  const { events, handleEvent } = useDemoEvents(onEvent);

  // The event log records transitions only. Measure the current overlap independently.
  React.useEffect(() => {
    const container = containerRef.current;
    const card = cardRef.current;
    if (!container || !card) return;

    const measure = () => {
      const root = getEffectiveRootBounds(container.getBoundingClientRect(), rootMargin);
      const rect = card.getBoundingClientRect();
      setRatio(getIntersectionRatio(rect, getIntersectionRect(rect, root)));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(card);
    container.addEventListener('scroll', measure, { passive: true });
    return () => {
      observer.disconnect();
      container.removeEventListener('scroll', measure);
    };
  }, [rootMargin]);

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 16,
        alignItems: 'start',
        fontFamily: 'sans-serif',
      }}
    >
      <section style={{ flex: '1 1 420px', maxWidth: 520, minWidth: 0 }}>
        <p style={{ margin: '0 0 12px' }}>
          Scroll inside the box. In{' '}
          <a
            href="https://atomtrigger.visiofutura.com/docs#docs-2-child-mode"
            target="_blank"
            rel="noopener noreferrer"
          >
            child mode
          </a>
          , AtomTrigger measures the card itself.
        </p>

        <div
          ref={containerRef}
          style={demoScrollContainerStyle}
          tabIndex={0}
          role="region"
          aria-label="Scrollable card example"
        >
          <div style={{ height: 460 }}>
            <p style={{ marginTop: 0 }}>
              <em>Top spacer</em>
            </p>
            <p>Keep scrolling until the observed card enters the scroll root.</p>
          </div>

          <AtomTrigger
            rootRef={containerRef}
            rootMargin={rootMargin}
            threshold={threshold}
            once={once}
            oncePerDirection={oncePerDirection}
            fireOnInitialVisible={fireOnInitialVisible}
            onEnter={onEnter}
            onLeave={onLeave}
            onEvent={handleEvent}
          >
            <article ref={cardRef} style={childCardStyle}>
              <p
                style={{
                  margin: '0 0 8px',
                  fontSize: 12,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#6d28d9',
                }}
              >
                Child Mode
              </p>
              <h3 style={{ margin: '0 0 8px', fontSize: 20 }}>Observed card</h3>
              <p style={{ margin: 0, lineHeight: 1.5 }}>
                This block is measured directly, so the threshold is based on the real card size.
              </p>
              <ChildThresholdMeter threshold={threshold} />
            </article>
          </AtomTrigger>

          <div style={{ height: 420, paddingTop: 12 }}>
            <p>
              <em>Bottom spacer</em>
            </p>
          </div>
        </div>
        <p style={{ margin: '10px 0 0', fontVariantNumeric: 'tabular-nums' }}>
          Current overlap{' '}
          <strong>{ratio > 0 && ratio < 0.001 ? '<0.1' : Number((ratio * 100).toFixed(1))}%</strong>
        </p>
      </section>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gap: 12,
          flex: '0 1 360px',
          minWidth: 0,
          overflowWrap: 'anywhere',
        }}
      >
        <EventLogPanel events={events} />
        <aside
          style={{
            border: '1px solid #d1d5db',
            background: '#f9fafb',
            padding: 12,
          }}
        >
          <strong>Child mode notes</strong>
          <p style={{ marginTop: 10 }}>
            <a
              href="https://atomtrigger.visiofutura.com/docs#docs-threshold"
              target="_blank"
              rel="noopener noreferrer"
            >
              Threshold
            </a>{' '}
            <code>{threshold}</code>
          </p>
          <p style={{ marginBottom: 0 }}>
            rootMargin: <code>{rootMargin}</code>
          </p>
        </aside>
      </div>
    </div>
  );
}
