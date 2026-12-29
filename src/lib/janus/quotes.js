/**
 * QUOTES CODE CAN FIND (pure). A judgment or a finding that rests on a source names the words it rests on, and code
 * looks them up. A quotation that stands nowhere in the source is not evidence, however plausible it reads.
 * Case, punctuation, line breaks and markup are ignored: what is compared is the sequence of words.
 */
export const flatText = (t) => ` ${String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** Every text an artifact holds, as one flat text: its strings in order, and with its field names in between. */
export function flatArtifact(value) {
  const leaves = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
    else if (v !== null && v !== undefined) leaves.push(String(v));
  };
  walk(value);
  return [flatText(leaves.join(" ")), flatText(JSON.stringify(value ?? "").replace(/\\[nrt]/g, " "))];
}

/** Whether `quote` stands in one of the flat texts. An ellipsis joins parts that must each be there. */
export function quotedIn(quote, flatTexts) {
  const parts = String(quote ?? "").split(/\[?(?:\.{3,}|…)\]?/).map(flatText).filter(p => p.trim());
  return parts.length > 0 && parts.every(p => flatTexts.some(t => t.includes(p)));
}