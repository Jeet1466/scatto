export const WATERMARK_CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];

export async function readWatermark(upload: FormDataEntryValue | null) {
  if (!(upload instanceof File) || !upload.size) return null;
  if (upload.size > 2_000_000) throw new Error("Choose a PNG or SVG under 2 MB.");
  const bytes = Buffer.from(await upload.arrayBuffer());
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { name: "logo.png", bytes };
  const svg = bytes.toString();
  if (/^\s*(?:<\?xml[^?]*\?>\s*)?<svg(?:\s|>)/i.test(svg) && !/<(?:script|foreignObject|!DOCTYPE)\b/i.test(svg)) {
    return { name: "logo.svg", bytes };
  }
  throw new Error("Choose a valid PNG or SVG.");
}
