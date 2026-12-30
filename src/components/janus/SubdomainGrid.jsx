import { Atom, Brain, Compass, Cpu, Database, Dices, Feather, FlaskConical, GitBranch, HeartPulse, Network, Plug, RefreshCw, Rocket, Scale, Server, Settings, Shield, ShieldAlert, ShieldCheck, TrendingUp, Waypoints, Eye, MessageSquare, Search } from "lucide-react";
import { getSubdomains, readSubdomain } from "@/lib/janus/protocolRegistry";
import Recorded from "@/components/janus/Recorded";

// Presentation only; names and roster come from the canonical registry.
const ICON = { ai_ml: Cpu, distributed_systems: Server, data_engineering: Database, cybersecurity: Shield, neuroscience: Brain, physics: Atom, systems_engineering: Settings,
  unified_ai_cognitive: Network, epistemology: Search, knowledge_representation: Waypoints, semantic_networks: GitBranch, systems_modeling: FlaskConical, computational_linguistics: MessageSquare,
  consciousness_theory: Eye, philosophy_of_mind: Compass, ethics_governance: Scale, ai_safety: ShieldCheck, risk_analysis: ShieldAlert,
  strategic_planning: TrendingUp, game_theory: Dices, mlops_product: Rocket, feedback_iteration: RefreshCw, technical_writing: Feather, behavioral_economics: HeartPulse, api_design: Plug };

/** What each subdomain of a domain saw and found. A Full run has all of them; a historical run is read through its retired keys. */
export default function SubdomainGrid({ domain, subdomains }) {
  const held = getSubdomains(domain).map(s => ({ ...s, said: readSubdomain(subdomains, s.id) })).filter(s => s.said?.perspective || s.said?.key_findings?.length);
  if (!held.length) return null;
  return (
    <section>
      <h4 className="font-semibold text-slate-900 dark:text-white mb-3">{held.length} subdomain perspective{held.length === 1 ? "" : "s"}</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {held.map(({ id, name, said }) => {
          const Icon = ICON[id] || Settings;
          return (
            <div key={id} className="bg-white/[0.12] dark:bg-white/[0.05] border border-slate-300/50 dark:border-white/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4)] rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Icon aria-hidden="true" className="w-4 h-4 shrink-0 text-blue-600 dark:text-violet-300" />
                <h5 className="text-sm font-semibold text-slate-900 dark:text-white">{name}</h5>
              </div>
              {said.perspective && <p className="text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed">{said.perspective}</p>}
              {said.key_findings?.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {said.key_findings.map((f, i) => <li key={i} className="text-sm text-slate-700 dark:text-slate-200 pl-3 border-l-2 border-slate-300/70 dark:border-white/25">{f}</li>)}
                </ul>
              )}
              <Recorded bare record={said} skip={["perspective", "key_findings"]} />
            </div>
          );
        })}
      </div>
    </section>
  );
}