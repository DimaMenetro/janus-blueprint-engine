import { useCallback, useEffect, useRef, useState } from "react";

const keyOf = (user) => `janus_prompt_draft:${user?.id || "none"}`;

/**
 * The query being written, kept on this device until it runs. A phone drops a page it has not shown for a while, and a
 * specification written in it would be gone. Kept per signed-in account; attached files are not kept.
 */
export function usePromptDraft(user, text, setText) {
  const [restored, setRestored] = useState(false);
  const ready = useRef(null); // the account whose draft was already read
  const key = keyOf(user);

  useEffect(() => {
    if (!user?.id || ready.current === key) return;
    ready.current = key;
    try {
      const kept = window.localStorage.getItem(key);
      if (kept) setText(now => { if (now.trim()) return now; setRestored(true); return kept; });
    } catch { /* storage is not available here: the page works without a draft */ }
  }, [key, user?.id, setText]);

  useEffect(() => {
    if (ready.current !== key) return undefined;
    const save = setTimeout(() => {
      try { if (text.trim()) window.localStorage.setItem(key, text); else window.localStorage.removeItem(key); } catch { /* as above, or it is full */ }
    }, 500);
    return () => clearTimeout(save);
  }, [text, key]);

  const forget = useCallback(() => { setRestored(false); try { window.localStorage.removeItem(key); } catch { /* as above */ } }, [key]);
  return { restored, forget };
}