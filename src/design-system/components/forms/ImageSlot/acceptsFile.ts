/** Whether `file` is one of the types `accept` lists — an extension (`.png`), a MIME type, or a family (`image/*`). */
export const acceptsFile = (file: File, accept: string | readonly string[]): boolean => {
  const types = (typeof accept === "string" ? accept.split(",") : accept).map((type) => type.trim().toLowerCase()).filter(Boolean);
  if (types.length === 0) return true;
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  return types.some((type) => {
    if (type.startsWith(".")) return name.endsWith(type);
    if (type.endsWith("/*")) return mime.startsWith(type.slice(0, -1));
    return mime === type;
  });
};
