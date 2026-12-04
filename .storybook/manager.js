import { addons } from 'storybook/manager-api';

addons.setConfig({
  layoutCustomisations: {
    // Hide the addon panel for stories tagged 'no-addon-panel'. e.g. 'useCanvasIndex' stories
    showPanel(state, defaultValue) {
      const tags = state.index?.[state.storyId]?.tags;
      return tags?.includes('no-addon-panel') ? false : defaultValue;
    },
  },
});
