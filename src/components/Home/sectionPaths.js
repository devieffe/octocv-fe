export const SECTION_PATHS = {
  hero: "/",
  features: "/features",
  "how-it-works": "/how-it-works",
  about: "/about",
  faq: "/faq",
  project: "/project",
};

export const SECTION_IDS_BY_PATH = {
  "/": "hero",
  "/features": "features",
  "/how-it-works": "how-it-works",
  "/about": "about",
  "/faq": "faq",
  "/project": "partnership",
};

export const sectionPathForId = (id) =>
  (id === "partnership" ? SECTION_PATHS.project : SECTION_PATHS[id]) || null;

const SECTION_IDS_BY_HASH = {
  hero: "hero",
  features: "features",
  "how-it-works": "how-it-works",
  about: "about",
  faq: "faq",
  project: "partnership",
  partnership: "partnership",
  cta: "cta",
};

export const sectionIdFromLocation = (pathname, hash = "") =>
  SECTION_IDS_BY_HASH[String(hash).replace(/^#/, "")] || SECTION_IDS_BY_PATH[pathname] || null;
