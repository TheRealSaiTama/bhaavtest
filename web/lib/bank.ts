import "server-only";
import manifest from "@/data/manifest.json";
import { Bank } from "./questions";
import type { Clip } from "./types";

export const bank = new Bank(manifest.clips as unknown as Clip[]);
