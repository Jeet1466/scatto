import { join } from "node:path";
export const working = (id: string) => join(process.cwd(), ".clipflow", id);
export const output = (id: string) => join(working(id), "video.mp4");
export const legacyOutput = (id: string) => join(process.cwd(), "public", "outputs", id + ".mp4");
export const validId = (id: string) => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
