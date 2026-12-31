export interface ProjectLink {
  key: string;
  value: string;
  // Only for links in REPEATABLE, which need a name to tell them apart.
  name?: string;
}

export const LINK_OPTIONS = [
  { value: "github", label: "GitHub" },
  { value: "live", label: "Live Demo" },
  { value: "playstore", label: "Play Store" },
  { value: "figma", label: "Figma" },
  { value: "youtube", label: "YouTube" },
  { value: "docs", label: "Documentation" },
];

// A project can have several apps in a store, so these can be added more than once.
const REPEATABLE = ["playstore"];

export const isRepeatable = (key: string) => REPEATABLE.includes(key);

// Two links of the same kind can only be told apart by their names.
export const lacksName = (links: ProjectLink[]) =>
  links.some(
    (link) =>
      isRepeatable(link.key) &&
      link.value.trim() &&
      !link.name?.trim() &&
      links.filter((other) => other.key === link.key && other.value.trim())
        .length > 1
  );

export const toSavedLinks = (links: ProjectLink[]): ProjectLink[] =>
  links
    .filter((link) => link.value.trim())
    .map(({ key, value, name }) =>
      isRepeatable(key) && name?.trim()
        ? { key, value, name: name.trim() }
        : { key, value }
    );
