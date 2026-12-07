import { PrismaClient } from "@prisma/client";
const globalDb = globalThis as typeof globalThis & { clipflowDb?: PrismaClient };
export const db = globalDb.clipflowDb ??= new PrismaClient();
