import { createElement, Fragment } from "react";
import type { Preview } from "@storybook/react-vite";
import { GlobalStyle } from "../src/apps/logsApp/theme/GlobalStyle";

const preview: Preview = {
  decorators: [
    (Story) =>
      createElement(
        Fragment,
        null,
        createElement(GlobalStyle),
        createElement(Story),
      ),
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
