const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]);
}

/** A room or a teacher that is actually known. The parser stores "—" for a missing value. */
export function known(value?: string | null): string | null {
  return value && value !== '—' ? value : null;
}
