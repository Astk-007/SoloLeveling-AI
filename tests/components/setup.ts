// jsdom does not implement ResizeObserver. recharts' ResponsiveContainer
// (used by the progress charts) relies on it, so provide a minimal stub.
if (typeof window.ResizeObserver === 'undefined') {
  // test-only jsdom stub; ResizeObserver is not in jsdom's DOM types
  (window as unknown as Record<string, unknown>).ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}
