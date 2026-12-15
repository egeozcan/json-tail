import { cleanup, screen } from "@testing-library/react";
import { composeStories, setProjectAnnotations } from "@storybook/react-vite";
import * as preview from "../.storybook/preview";

setProjectAnnotations(preview);

// Every *.stories.tsx file, so new stories are covered automatically.
type StoryModule = Parameters<typeof composeStories>[0];
interface RunnableStory {
  run: () => Promise<void>;
}

const storyFiles = import.meta.glob<StoryModule>("./**/*.stories.tsx", {
  eager: true,
});

const stories = Object.entries(storyFiles).flatMap(([file, module]) =>
  Object.entries(composeStories(module)).map(
    ([name, story]) => [`${file} › ${name}`, story as RunnableStory] as const,
  ),
);

afterEach(cleanup);

describe("stories", () => {
  it("are all discovered", () => {
    expect(stories.length).toBeGreaterThanOrEqual(4);
  });

  it.each(stories)("%s renders without errors", async (_name, story) => {
    const errors: unknown[] = [];
    const spy = vi
      .spyOn(console, "error")
      .mockImplementation((...args) => errors.push(args));

    await story.run();

    spy.mockRestore();
    expect(errors).toEqual([]);
    expect(screen.queryAllByRole("button").length).toBeGreaterThan(0);
  });
});
