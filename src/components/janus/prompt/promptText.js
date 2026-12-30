import { BookOpenText, PenLine } from "lucide-react";
import { wordsIn } from "@/lib/janus/documentReading";

export const PROMPT_VIEWS = [{ value: "write", label: "Write", icon: PenLine }, { value: "read", label: "Read", icon: BookOpenText }];
export const PROMPT_PLACEHOLDER = "What should Janus work out? State the objective, what constrains it and what a good outcome is. Paste a whole specification, or attach it as a document.";
const n = (x) => x.toLocaleString("en-US");
/** How large the query is, in the operator's terms. */
export const promptSaid = (text, sections = 0) => (!text.trim() ? "Empty" : [`${n(wordsIn(text))} words`, `${n(text.length)} characters`, sections ? `${n(sections)} headings` : null].filter(Boolean).join(" · "));