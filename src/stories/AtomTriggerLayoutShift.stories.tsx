import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { AtomTrigger } from '../index';
import type { AtomTriggerEvent } from '../AtomTrigger.types';

type Props = {
  customRoot: boolean;
  child: boolean;
  horizontal: boolean;
  margin: string;
  border: number;
  empty: boolean;
  line?: boolean;
  changeOverflow?: boolean;
  scale: number;
};

function LayoutShift({
  customRoot,
  child,
  horizontal,
  margin,
  border,
  empty,
  line,
  scale,
  changeOverflow,
}: Props) {
  const width = line && !horizontal ? 0 : 40;
  const height = line && horizontal ? 0 : 40;
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [events, setEvents] = React.useState<AtomTriggerEvent[]>([]);
  return (
    <>
      <style>{`.shift-target { width: ${width}px; height: ${height}px; flex: none; background: teal; }`}</style>
      <div
        ref={rootRef}
        data-testid="root"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          display: 'flex',
          alignItems: 'center',
          border: border + 'px solid red',
          boxSizing: 'border-box',
          transform: scale === 1 ? undefined : `scale(${scale})`,
          transformOrigin: 'top left',
          flexDirection: horizontal ? 'row' : 'column',
          width: customRoot ? 240 : '100vw',
          height: customRoot ? 200 : '100vh',
          overflow: customRoot && !changeOverflow ? 'hidden' : 'visible',
        }}
      >
        <div data-testid="spacer" style={{ flex: '0 0 20px' }} />
        <AtomTrigger
          rootRef={customRoot ? rootRef : undefined}
          rootMargin={margin}
          threshold={child || line ? 0.75 : 0}
          className={child || empty ? undefined : 'shift-target'}
          onEvent={event => setEvents(previous => [...previous, event])}
        >
          {child ? <div className="shift-target" /> : null}
        </AtomTrigger>
      </div>
      <output data-testid="events" style={{ position: 'fixed', bottom: 0 }}>
        {events
          .map(e =>
            [
              e.type,
              e.position,
              e.movementDirection,
              e.counts.entered,
              e.counts.left,
              e.isInitial,
            ].join(':'),
          )
          .join(' ')}
      </output>
    </>
  );
}

const meta = {
  title: 'Internal Tests/AtomTrigger Interactions/Layout Shift',
  component: LayoutShift,
  tags: ['!dev', '!autodocs'],
  args: {
    customRoot: false,
    child: false,
    horizontal: false,
    margin: '0px',
    border: 0,
    empty: false,
    scale: 1,
  },
} satisfies Meta<Props>;

export default meta;
type Story = StoryObj<typeof meta>;

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
const settle = async () => {
  // Allow layout, native observer delivery and the scheduler's following frame.
  for (let i = 0; i < 5; i++) await frame();
};

const play: Story['play'] = async ({ canvas, args }) => {
  const root = canvas.getByTestId('root');
  const spacer = canvas.getByTestId('spacer');
  const target = spacer.nextElementSibling!;
  const events = canvas.getByTestId('events');
  const { horizontal, margin, child, border, empty, line, scale } = args;
  await settle();
  const size = horizontal ? root.offsetWidth : root.offsetHeight;
  const offset = Number.parseFloat(margin) * (margin.endsWith('%') ? size / 100 : 1 / scale);
  const edge = size + offset;
  const position = horizontal ? 'left' : 'top';
  const state = () => [
    window.scrollX,
    window.scrollY,
    window.innerWidth,
    window.innerHeight,
    root.scrollTop,
    root.scrollLeft,
    root.clientHeight,
    root.clientWidth,
    target.clientWidth,
    target.clientHeight,
  ];
  const initial = state();
  expect(events.textContent).toBe('');
  expect(target.getBoundingClientRect()[position]).toBeCloseTo((20 + border) * scale, 1);

  const move = async (coordinate: number) => {
    spacer.style.flexBasis = coordinate - border + 'px';
    await Promise.all(spacer.getAnimations().map(animation => animation.finished));
    await settle();
    expect(target.getBoundingClientRect()[position]).toBeCloseTo(coordinate * scale, 1);
    expect(state()).toEqual(initial);
  };
  const leave = horizontal ? 'leave:right:right' : 'leave:below:down';
  const enter = horizontal ? 'enter:inside:left' : 'enter:inside:up';
  const log: string[] = [];
  if (args.changeOverflow) {
    root.style.overflow = 'hidden';
    await settle();
    // Cross the inner edge first. The outer edge still overlaps by five pixels.
    await move(edge - 5);
    expect(events.textContent).toBe('');
  }
  for (let count = 1; count <= 2; count++) {
    if (count === 2) spacer.style.transition = 'flex-basis 80ms linear';
    if (scale !== 1 && count === 1) {
      // Approach the boundary while active, before any transitionend can wake the scheduler.
      await move(edge - 12);
      expect(events.textContent).toBe('');
    }
    if (line) {
      await move(edge - 1);
      expect(events.textContent).toBe(log.join(' '));
    }
    await move(count === 1 && !empty && !line && scale <= 1 ? edge + 40 : edge);
    log.push([leave, count - 1, count, false].join(':'));
    await waitFor(() => expect(events.textContent).toBe(log.join(' ')));
    if (line) await move(edge + 10);
    if (child || line) {
      await move(edge - 29);
      expect(events.textContent).toBe(log.join(' '));
    }
    await move(edge - (empty ? 1 : 30));
    log.push([enter, count, count, false].join(':'));
    await waitFor(() => expect(events.textContent).toBe(log.join(' ')));
    if (child) {
      await move(edge - 12);
      expect(events.textContent).toBe(log.join(' '));
    }
  }
};

export const ViewportMarker: Story = { play };
export const ContainerMarker: Story = { args: { customRoot: true }, play };
export const ViewportChild: Story = {
  args: { child: true, horizontal: true, margin: '20px' },
  play,
};
export const ContainerChild: Story = {
  args: { customRoot: true, child: true, margin: '-10%' },
  play,
};

export const BorderedRoot: Story = { args: { customRoot: true, child: true, border: 10 }, play };
export const ChangingOverflow: Story = {
  args: { customRoot: true, child: true, border: 10, changeOverflow: true },
  play,
};
export const EmptyMarker: Story = { args: { customRoot: true, empty: true }, play };
export const ZeroWidthChild: Story = { args: { customRoot: true, child: true, line: true }, play };
export const ZeroHeightMarker: Story = {
  args: { customRoot: true, horizontal: true, line: true },
  play,
};
export const ScaledDownRoot: Story = {
  args: { customRoot: true, child: true, scale: 0.8 },
  play,
};
export const ScaledUpRoot: Story = {
  args: { customRoot: true, child: true, scale: 1.25 },
  play,
};
export const ScaledEmptyMarker: Story = {
  args: { customRoot: true, empty: true, scale: 0.8 },
  play,
};
export const ScaledBorderedRoot: Story = {
  args: {
    customRoot: true,
    child: true,
    horizontal: true,
    border: 10,
    scale: 1.25,
    margin: '10px',
  },
  play,
};
