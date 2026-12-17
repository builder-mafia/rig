// Split only skill metadata. Ordinary Markdown thematic breaks must stay visible.
export function splitSkillMarkdown(markdown: string) {
  const header = markdown.match(
    /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/,
  );
  if (!header || !/^(?:name|description):/m.test(header[1]))
    return { metadata: '', body: markdown };
  return { metadata: header[1], body: markdown.slice(header[0].length) };
}
