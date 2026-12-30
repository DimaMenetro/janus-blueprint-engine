import { useMemo } from "react";
import { CornerDownRight } from "lucide-react";
import { carriedIn } from "@/lib/janus/runRecord";

const OUTCOME = { deferred: "Deferred", rejected: "Not followed" };

/** The way back from the advice to the plan: which step and substep carry a recommendation out, or why none does. */
export default function CarriedInPlan({ id, blueprint }) {
  const at = useMemo(() => carriedIn(blueprint)[id] || [], [blueprint, id]);
  if (!blueprint) return null;
  const decided = (blueprint.recommendation_dispositions || []).find(d => d.recommendation === id);
  if (!at.length && !decided) return null;
  return (
    <div className="mb-3 pl-3 border-l-2 border-emerald-400/60 dark:border-emerald-500/50 text-sm text-slate-700 dark:text-slate-200 space-y-1.5">
      {at.map(x => (
        <p key={x.step} className="flex items-start gap-1.5">
          <CornerDownRight aria-hidden="true" className="w-3.5 h-3.5 mt-1 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span><strong className="font-semibold">Step {x.step}, {x.title}.</strong>{x.substeps.length ? ` Carried out by: ${x.substeps.join("; ")}.` : ""}{x.takes ? ` Takes from it: ${x.takes}` : ""}</span>
        </p>
      ))}
      {!at.length && OUTCOME[decided.disposition] && <p><strong className="font-semibold">{OUTCOME[decided.disposition]}.</strong> {decided.reasoning}</p>}
    </div>
  );
}