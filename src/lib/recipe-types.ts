export type Recipe = {
  id: number;
  title: string;
  ingredients: string[];
  effortScore: number;
  instructions: string;
};

export function parseIngredients(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map(String).map((item) => item.trim()).filter(Boolean);
    }
  } catch {
    // fall through to line split
  }
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function serializeIngredients(ingredients: string[]) {
  return JSON.stringify(
    ingredients.map((item) => item.trim()).filter(Boolean),
  );
}

export const DINNER_CHORE_TITLES = ["make dinner"] as const;

export function choreTitleIsDinner(title: string) {
  const normalized = title.trim().toLowerCase();
  return DINNER_CHORE_TITLES.some((entry) => normalized === entry);
}
