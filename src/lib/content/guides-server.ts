import "server-only";
import { LIFE_SITUATIONS, mergeGuides } from "./guides";
import { TOPICS } from "./data";
import { getPublishedGuides } from "./published";
import type { LifeSituation, Topic } from "./types";

export async function getLifeSituations(): Promise<LifeSituation[]> {
  return mergeGuides("life", LIFE_SITUATIONS, await getPublishedGuides("life"));
}
export async function getTopics(): Promise<Topic[]> {
  return mergeGuides("topic", TOPICS, await getPublishedGuides("topic"));
}
