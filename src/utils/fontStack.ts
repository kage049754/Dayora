export function getFontStackForTheme(fontFamily: string): string {
  if (fontFamily === 'Plus Jakarta Sans') {
    return "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif";
  }
  if (fontFamily === 'Inter') {
    return "'Inter Variable', 'Plus Jakarta Sans Variable', sans-serif";
  }
  return 'system-ui, sans-serif';
}
