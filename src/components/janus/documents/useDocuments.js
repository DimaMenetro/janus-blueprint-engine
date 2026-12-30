import { useCallback, useRef, useState } from "react";
import { extensionOf, readDocument, refusalOf } from "@/lib/janus/documentReading";

/**
 * The documents attached to the prompt being written. Each is read as soon as it arrives. `ready` holds what a run is given;
 * while `reading` or `failed` is not zero the run does not start, so none is ever left out without the operator knowing.
 */
export function useDocuments() {
  const [items, setItems] = useState([]);
  const [refusals, setRefusals] = useState([]);
  const files = useRef(new Map()); // the file of each item, for another try at reading it
  const next = useRef(0);

  const read = useCallback(async (key) => {
    const settle = (patch) => setItems(now => now.map(i => (i.key === key ? { ...i, ...patch } : i)));
    settle({ state: "reading", error: null });
    try {
      const doc = await readDocument(files.current.get(key));
      setItems(now => {
        const twin = now.find(i => i.key !== key && i.doc?.sha256 === doc.sha256);
        if (!twin) return now.map(i => (i.key === key ? { ...i, state: "ready", doc } : i));
        setRefusals([`${doc.name}: the same file is already attached${twin.name === doc.name ? "" : ` as ${twin.name}`}.`]);
        return now.filter(i => i.key !== key);
      });
    } catch (e) { settle({ state: "failed", error: e.message }); }
  }, []);

  const add = useCallback((list) => {
    const arrived = [...(list || [])], refused = arrived.map(refusalOf);
    setRefusals([...new Set(refused.filter(Boolean))]);
    const fresh = arrived.filter((_, i) => !refused[i]).map(file => {
      const key = `d${next.current += 1}`;
      files.current.set(key, file);
      return { key, name: file.name, bytes: file.size, ext: extensionOf(file.name), state: "reading", error: null, doc: null };
    });
    setItems(now => [...now, ...fresh]);
    fresh.forEach(i => read(i.key));
  }, [read]);

  const remove = useCallback((key) => { files.current.delete(key); setRefusals([]); setItems(now => now.filter(i => i.key !== key)); }, []);
  const clear = useCallback(() => { files.current.clear(); setRefusals([]); setItems([]); }, []);

  const dismiss = useCallback(() => setRefusals([]), []);

  return { items, refusals, add, remove, clear, dismiss, retry: read, ready: items.filter(i => i.state === "ready").map(i => i.doc),
    reading: items.filter(i => i.state === "reading").length, failed: items.filter(i => i.state === "failed").length };
}