/**
 * THE COGNITION OF A RUN AS MARKDOWN. Each domain begins with what a reader looks for first and then writes everything else
 * it holds (recordMarkdown): no field is left out because this layout does not name it. Lists a Blueprint step cites by
 * place (corpus:1, animus:2) are numbered.
 */
import { EXECUTION_MODES } from "./janusSchema";
import { protocolLabel, getSubdomains, readSubdomain, subdomainLabel, PAIRS, PATTERNS, pairLabel, DOMAINS } from "@/lib/janus/protocolRegistry";
import { blueprintMarkdown } from "@/lib/janus/blueprintMarkdown";
import { bullets, field, fields, filled } from "@/lib/janus/recordMarkdown";

/** The 25 perspectives, under their names; one a historical run holds under a retired key is read through the registry. */
function subdomainsMarkdown(domain, subdomains) {
  if (!filled(subdomains)) return "";
  const known = getSubdomains(domain).map(({ id, name }) => [name, readSubdomain(subdomains, id)]);
  const read = new Set(known.map(([, sub]) => sub));
  const all = [...known, ...Object.entries(subdomains).filter(([, sub]) => !read.has(sub)).map(([key, sub]) => [`${subdomainLabel(key)} (${key})`, sub])].filter(([, sub]) => filled(sub));
  return `### Subdomain perspectives\n\n${all.map(([name, sub]) => `#### ${name}\n\n${sub.perspective ? `*${sub.perspective}*\n\n` : ""}${bullets(sub.key_findings)}${filled(sub.key_findings) ? "\n" : ""}${fields(sub, { skip: ["perspective", "key_findings"] })}`).join("")}`;
}
/** Claims and recommendations: the id and its confidence as the heading, the statement, then all it carries. */
const statements = (title, items, tag) => (!filled(items) ? "" : `### ${title}\n\n${items.map(x => `#### ${x.id ?? ""} [${x[tag] ?? "no confidence"}]\n\n${x.text ?? ""}\n\n${fields(x, { skip: ["id", tag, "text"] })}`).join("")}`);

const DOMAIN_LAYOUT = {
  refresh: (d) => fields(d, { first: ["mode", "attempted", "limitations", "key_developments", "challenges", "subdomain_updates"], skip: ["sources"] })
    + (filled(d.sources) ? `### Evidence cited\n\n${bullets(d.sources)}\n` : ""),
  corpus: (d) => fields(d, { first: ["system_model", "constraints", "mechanisms", "enabling_dependencies", "feasibility_notes"], skip: ["subdomains"], number: ["constraints"] }),
  cogito: (d) => statements("Claims", d.claims, "tag") + fields(d, { first: ["reasoning_map", "causal_chains", "hypotheses", "formal_models", "associative_leaps"], skip: ["claims", "subdomains"] }),
  animus: (d) => fields(d, { first: ["intent_model", "consciousness_boundary", "ethical_stance", "boundary_checks", "disallowed_moves", "moral_reasoning"], skip: ["subdomains"], number: ["boundary_checks"] }),
  actus: (d) => statements("Recommendations", d.recommendations, "inherited_confidence") + fields(d, { first: ["technical_summary", "strategic_plan"], skip: ["recommendations", "subdomains"] }),
  synthesis: (d) => {
    const matrix = d.intersection_matrix || {}, pair = (label, x) => `#### ${label}\n\n${fields(x, { first: ["insight", "tension", "resolution"] })}`;
    const pairs = PAIRS.filter(p => filled(matrix[p.id])).map(p => pair(pairLabel(p), matrix[p.id])).join("")
      + Object.entries(matrix).filter(([k, x]) => !PAIRS.some(p => p.id === k) && filled(x)).map(([k, x]) => pair(k, x)).join("");
    // alignment_engine: the earlier name of Empathy-Driven Strategy, on historical runs.
    const patterns = PATTERNS.map(p => [p, d[p.id] || (p.id === "empathy_driven_strategy" ? d.alignment_engine : null)]).filter(([, x]) => filled(x))
      .map(([p, x]) => `#### ${p.section} ${p.name}\n\n${fields(x, { first: p.fields })}`).join("");
    const shown = ["intersection_matrix", ...PATTERNS.map(p => p.id), ...(d.empathy_driven_strategy ? [] : ["alignment_engine"])];
    return fields(d, { first: ["key_takeaways", "constraint_collisions", "limitation_foreground"], skip: shown })
      + (pairs ? `### Six pairwise intersections\n\n${pairs}` : "") + (patterns ? `### Four emergent patterns\n\n${patterns}` : "");
  },
};
const TITLES = { refresh: "Refresh", synthesis: "Section V: Synthesis, the Nexus" };

/** Every domain artifact the run holds, in protocol order. */
export function domainsMarkdown(data) {
  return Object.entries(DOMAIN_LAYOUT).filter(([key]) => filled(data[key]))
    .map(([key, write]) => `## ${TITLES[key] || `Section ${DOMAINS[key].section}: ${DOMAINS[key].label}`}\n\n${write(data[key])}${DOMAINS[key] ? subdomainsMarkdown(key, data[key].subdomains) : ""}`).join("");
}

export function generateMarkdown(data, executionMode) {
  const mode = EXECUTION_MODES[String(executionMode || "standard").toUpperCase()] || EXECUTION_MODES.STANDARD;
  return `# Janus SME Protocol — ${protocolLabel()}\n\n${field("mode", mode.label)}${domainsMarkdown(data)}${blueprintMarkdown(data.blueprint)}`;
}