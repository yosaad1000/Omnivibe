import { strToU8, zipSync } from "fflate";

export function zipTextFiles(files: Record<string, string>) {
  const entries: Record<string, Uint8Array> = {};
  for (const [filePath, content] of Object.entries(files)) {
    if (typeof content !== "string") continue;
    entries[filePath] = strToU8(content);
  }
  return zipSync(entries, { level: 6 });
}
