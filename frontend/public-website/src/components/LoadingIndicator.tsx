import { useEffect, useState } from 'react';

// Number of in-flight requests after which the indicator becomes visible.
// Short requests shouldn't flash the indicator; only sustained activity should.
const SHOW_AFTER_MS = 300;

/**
 * Global network activity indicator.
 *
 * Tracks in-flight XHR requests (axios uses XHR by default) and shows a
 * small spinner while requests are pending. The indicator is positioned
 * above the floating theme/command-palette buttons (bottom-right) so it
 * never overlaps them, and it is hidden via opacity (not unmounted) so the
 * toast doesn't cause layout shift.
 */
export const LoadingIndicator: React.FC = () => {
  const [activeCount, setActiveCount] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let count = 0;
    let showTimer: number | undefined;

    const update = () => {
      setActiveCount(count);
      if (count > 0) {
        if (showTimer === undefined) {
          showTimer = window.setTimeout(() => {
            if (count > 0) setVisible(true);
            showTimer = undefined;
          }, SHOW_AFTER_MS);
        }
      } else {
        if (showTimer !== undefined) {
          window.clearTimeout(showTimer);
          showTimer = undefined;
        }
        setVisible(false);
      }
    };

    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;

    // Flag marking an XHR as counted. Stored on the instance so both the
    // open and send patches can see it (a closure variable in patchOpen
    // would be invisible to patchSend, leaving the counter stuck).
    const COUNTED_FLAG = '__cmsLoadingCounted';

    const patchOpen = function (this: XMLHttpRequest, ...args: any[]) {
      const xhr = this;
      // Only decrement once per request, even if open() is called multiple times
      const listener = () => {
        if ((xhr as any)[COUNTED_FLAG]) {
          (xhr as any)[COUNTED_FLAG] = false;
          count = Math.max(0, count - 1);
          update();
        }
        xhr.removeEventListener('loadend', listener);
      };
      xhr.addEventListener('loadend', listener);
      return origOpen.apply(xhr, args as any);
    };

    const patchSend = function (this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
      (this as any)[COUNTED_FLAG] = true;
      count++;
      update();
      return origSend.call(this, body);
    };

    XMLHttpRequest.prototype.open = patchOpen as typeof XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.send = patchSend as typeof XMLHttpRequest.prototype.send;

    return () => {
      XMLHttpRequest.prototype.open = origOpen;
      XMLHttpRequest.prototype.send = origSend;
      if (showTimer !== undefined) window.clearTimeout(showTimer);
    };
  }, []);

  if (activeCount === 0 && !visible) return null;

  return (
    <div
      className="fixed bottom-24 right-4 z-30 flex items-center gap-2 rounded-full border border-gray-200 bg-white/90 px-3 py-2 shadow-lg backdrop-blur-sm transition-opacity duration-200 md:bottom-28 md:right-6"
      role="status"
      aria-label="Loading content"
      aria-hidden={!visible}
      style={{ opacity: visible ? 1 : 0, pointerEvents: 'none' }}
    >
      <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      <span className="text-xs font-medium text-gray-600">Loading...</span>
    </div>
  );
};
