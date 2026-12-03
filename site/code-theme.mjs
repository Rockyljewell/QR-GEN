// Monochrome syntax theme for the house style: ink on paper, weight instead of colour.
// Used by Markdown code fences (astro.config.mjs) and by <Code> in components.
const INK = "#101110";
const SOFT = "#3d3e3a"; // strings and literals, 9:1 on the code tint
const MUTED = "#5c5d58"; // comments, 5.4:1 on the code tint

export default {
  name: "qrgen-paper",
  type: "light",
  colors: {
    "editor.background": "#ecebe5",
    "editor.foreground": INK,
  },
  tokenColors: [
    { scope: ["comment", "punctuation.definition.comment", "string.comment"], settings: { foreground: MUTED } },
    {
      scope: ["keyword", "storage", "storage.type", "storage.modifier", "keyword.control", "keyword.operator.new", "entity.name.tag", "support.type.property-name.json", "entity.name.function", "support.function", "meta.function-call.generic"],
      settings: { foreground: INK, fontStyle: "bold" },
    },
    { scope: ["keyword.operator", "punctuation"], settings: { foreground: INK, fontStyle: "" } },
    { scope: ["string", "string.quoted", "string.template", "constant.numeric", "constant.language", "constant.character", "string.regexp"], settings: { foreground: SOFT } },
    { scope: ["entity.other.attribute-name", "variable", "variable.parameter", "meta.object-literal.key", "support.variable", "entity.name.type", "support.class"], settings: { foreground: INK } },
    { scope: ["markup.heading", "markup.bold"], settings: { foreground: INK, fontStyle: "bold" } },
    { scope: ["markup.inserted", "markup.deleted", "markup.changed"], settings: { foreground: INK } },
  ],
};
