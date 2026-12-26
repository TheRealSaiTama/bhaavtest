import "server-only";
import manifest from "@/data/manifest.json";
import heardBySaaras from "@/data/heard.json";
import { Bank } from "./questions";
import type { Heard } from "./results";
import type { Clip } from "./types";

export const clips = manifest.clips as unknown as Clip[];
export const heard = heardBySaaras as Record<string, Heard>;
export const bank = new Bank(clips);
