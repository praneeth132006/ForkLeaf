/** The language a note says it is in (`lang: fr`), when it is one a browser knows. */
export function noteLanguage(frontmatter: Record<string, unknown> | undefined): string | null {
  const value = frontmatter?.lang ?? frontmatter?.language;
  if (typeof value !== "string" || !/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(value.trim()))
    return null;
  return value.trim();
}

export function isEnglish(language: string | null): boolean {
  return language === null || /^en(-|$)/i.test(language);
}
