import groups from "./draft-groups";
import { byId } from "./everyday";
export const sections = ["vocabulary", "grammar", "terminology"] as const;
export type Section = (typeof sections)[number];
export type Draft = {
  target: string;
  section: Section;
  english: string;
  somali: string;
  domain: string;
  example?: { english: string; somali: string };
  seed?: string;
  project?: boolean;
};
export const drafts = new Map<string, Draft>();
function add(d: Draft) {
  drafts.set(d.target, d);
}
const forms = ["Request", "Prohibition", "Question", "Statement"];
for (const [english, somali, domain, ...ids] of groups) {
  add({
    section: "vocabulary",
    english,
    somali,
    domain,
    example: byId.get(ids[0]),
    target: "v52.1/word/" + ids[0],
  });
  if (ids.length === 4)
    ids.forEach((id, i) => {
      const pair = byId.get(id)!;
      add({
        section: "grammar",
        english: pair.english,
        somali: pair.somali,
        domain: forms[i],
        target: "v52.1/form/" + id,
      });
    });
}
const terms: Record<string, string[]> = {
  "tech-actions-save": ["save", "kaydi", "V52-124bdbdf2e"],
  "tech-actions-send": ["send", "dir", "V52-384db779b0"],
  "tech-actions-delete": ["delete", "tirtir", "V52-ff8b16e410"],
  "tech-actions-copy": ["copy", "koobiyee", "V52-93f442b920"],
};
terms["tech-navigation-overview"] = ["overview", "Dulmar"];
for (const [seed, [english, somali, id]] of Object.entries(terms)) {
  add({
    section: "terminology",
    english,
    somali,
    seed,
    project: !id,
    domain: seed.split("-")[1],
    example: byId.get(id),
    target: "v52.1/" + seed,
  });
}
export const termDrafts = new Map(
  [...drafts.values()].filter((d) => d.seed).map((d) => [d.seed!, d]),
);
