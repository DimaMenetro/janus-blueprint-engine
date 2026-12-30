import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Download, FileJson, FileText, Printer } from "lucide-react";
import { reconstructFullJson, reconstructFullMarkdown } from "../exportUtils";
import { standingOf, titleOf } from "@/lib/janus/runRecord";

const slug = (run) => `janus-${titleOf(run, 48).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "run"}-${String(run.id).slice(-6)}`;
const BUTTON = "inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 h-11 px-5 rounded-full text-sm font-semibold border transition-colors";
const QUIET = `${BUTTON} border-slate-300/70 dark:border-white/20 bg-white/50 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-white/[0.12]`;
const STRONG = `${BUTTON} border-slate-700/60 dark:border-slate-300/60 bg-slate-800/[0.88] dark:bg-slate-200/[0.88] text-white dark:text-slate-900 hover:bg-slate-900 dark:hover:bg-white`;

function download(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000); // some browsers start reading only after the click has returned
}

/** One way out of the app: what it contains, and the ways to take it. `make` writes it when it is asked for, not before. */
function Export({ icon: Icon, title, note, make, name, type }) {
  const [said, setSaid] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(make()); setSaid("Copied"); } catch { setSaid("This browser did not allow copying. Download it instead."); }
    setTimeout(() => setSaid(""), 3000);
  };
  return (
    <section className="rounded-2xl border border-white/60 dark:border-white/15 bg-white/30 dark:bg-white/[0.04] p-5">
      <div className="flex items-start gap-3 mb-4">
        <Icon aria-hidden="true" className="w-5 h-5 mt-0.5 shrink-0 text-slate-600 dark:text-slate-300" />
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-white">{title}</h4>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">{note}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={copy} className={QUIET}>{said === "Copied" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{said === "Copied" ? "Copied" : "Copy"}</button>
        <button type="button" onClick={() => download(make(), name, type)} className={STRONG}><Download className="w-4 h-4" />Download</button>
      </div>
      <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{said && said !== "Copied" ? <span className="block mt-3">{said}</span> : null}</p>
    </section>
  );
}

/** The ways the result leaves the app. Each carries how the result stands: released or not, by whom written, what is open. */
export default function ExportTab({ view, fullPrompt, isAdmin }) {
  const { run } = view, standing = standingOf(view), name = slug(run);
  return (
    <div className="space-y-5 p-4 sm:p-6">
      <p className="text-sm text-slate-700 dark:text-slate-200">
        <strong className="font-semibold">{standing.label}.</strong> Every export says this first, with the models that wrote it and {standing.open.length ? `the ${standing.open.length} open point${standing.open.length === 1 ? "" : "s"} on record` : "that nothing is on record as open"}.
      </p>
      {view.artifacts.blueprint && (
        <section className="rounded-2xl border border-white/60 dark:border-white/15 bg-white/30 dark:bg-white/[0.04] p-5">
          <div className="flex items-start gap-3 mb-4">
            <Printer aria-hidden="true" className="w-5 h-5 mt-0.5 shrink-0 text-slate-600 dark:text-slate-300" />
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white">Print or PDF</h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">The whole Blueprint set for paper, with its dependency and risk diagrams.</p>
            </div>
          </div>
          <Link to={`/BlueprintPrint?id=${run.id}`} className={STRONG} style={{ maxWidth: 260 }}>Open the print view</Link>
        </section>
      )}
      <Export icon={FileText} title="Markdown" note="Everything the run holds, to read: the Blueprint, the cognition behind it, the evaluation, the versions." make={() => reconstructFullMarkdown(view)} name={`${name}.md`} type="text/markdown" />
      <Export icon={FileJson} title="JSON" note="Everything as it is stored, for another system: with the text of attached documents and every version's provenance." make={() => reconstructFullJson(view)} name={`${name}.json`} type="application/json" />
      {isAdmin && fullPrompt && <Export icon={FileText} title="Full prompt" note="The complete prompt of this historical run. Operators only." make={() => fullPrompt} name={`${name}-prompt.txt`} type="text/plain" />}
    </div>
  );
}