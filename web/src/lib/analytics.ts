// Custom PostHog events. Safe to call anywhere: it does nothing when PostHog is not on the page
// (no key, another host, ?notrack=1). Before the SDK loads, the snippet's stub queues the event.

type Props = Record<string, string | number | boolean | null>;

interface PostHogLike {
  capture?: (event: string, props?: Props) => void;
}

export const track = (event: string, props?: Props): void => {
  try {
    (window as unknown as { posthog?: PostHogLike }).posthog?.capture?.(event, props);
  } catch {
    // analytics must never break the page
  }
};
