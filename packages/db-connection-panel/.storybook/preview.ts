import type { Preview } from '@storybook/react-vite';
import '../src/styles.css';

const preview: Preview = {
  parameters: {
    layout: 'centered',
    backgrounds: {
      default: 'RewindDB',
      values: [{ name: 'RewindDB', value: '#121317' }],
    },
  },
};

export default preview;
