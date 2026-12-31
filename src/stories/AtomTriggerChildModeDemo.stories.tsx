import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChildModeDemo, type ChildModeDemoProps } from './components/ChildModeDemoLayouts';
import { atomTriggerActionArgs, atomTriggerArgTypes } from './storybookArgs';

const meta: Meta<ChildModeDemoProps> = {
  title: 'AtomTrigger Demo/Child Mode',
  component: ChildModeDemo,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Measure a single element in [child mode](https://atomtrigger.visiofutura.com/docs#docs-2-child-mode). A [custom component](https://atomtrigger.visiofutura.com/docs#docs-custom-components) must pass its ref to a DOM element.',
      },
    },
    controls: {
      expanded: true,
    },
  },
  args: {
    ...atomTriggerActionArgs,
    once: false,
    oncePerDirection: false,
    fireOnInitialVisible: false,
    rootMargin: '0px',
    threshold: 0,
  },
  argTypes: atomTriggerArgTypes,
};

export default meta;

type Story = StoryObj<typeof meta>;

export const BasicChildMode: Story = {
  render: args => <ChildModeDemo {...args} />,
};

export const ThresholdChildMode: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Scroll until 75% of the card is in view, then back to 30%. The card stays active until it leaves completely. See the [threshold rules](https://atomtrigger.visiofutura.com/docs#docs-threshold).',
      },
    },
  },
  args: {
    threshold: 0.75,
  },
  render: args => <ChildModeDemo {...args} />,
};
