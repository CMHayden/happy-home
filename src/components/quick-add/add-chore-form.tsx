"use client";

import { useState, useTransition } from "react";
import { createChore } from "@/app/actions/quick-add";
import type { ChoreTemplate } from "@/lib/chore-templates";
import { choreTitleIsDinner } from "@/lib/recipe-types";
import type { Recipe } from "@/lib/recipe-types";
import {
  formatUpcomingDayLabel,
  formatWeekdayLabel,
  getNextDateForWeekday,
  getTodayDateString,
  getWeekdayKeyForDate,
  weekdayKeys,
  type WeekdayKey,
} from "@/lib/date";
import { ChoreTemplateCombobox } from "./chore-template-combobox";
import {
  ChipButton,
  FieldLabel,
  FormError,
  QuickAddSheet,
  Select,
  SubmitButton,
} from "./quick-add-sheet";

type AddChoreFormProps = {
  open: boolean;
  usernames: string[];
  currentUsername: string;
  choreTemplates: ChoreTemplate[];
  recipes: Recipe[];
  onClose: () => void;
  onSuccess: () => void;
};

export function AddChoreForm({
  open,
  usernames,
  currentUsername,
  choreTemplates,
  recipes,
  onClose,
  onSuccess,
}: AddChoreFormProps) {
  const today = getTodayDateString();
  const defaultWeekday = getWeekdayKeyForDate(today);

  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [title, setTitle] = useState("");
  const [effortScore, setEffortScore] = useState("3");
  const [recipeId, setRecipeId] = useState("");
  const [weekdays, setWeekdays] = useState<WeekdayKey[]>([defaultWeekday]);
  const [wasOpen, setWasOpen] = useState(open);

  // Reset fields when the sheet opens (prop → state sync during render).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setTitle("");
      setEffortScore("3");
      setRecipeId("");
      setWeekdays([getWeekdayKeyForDate(getTodayDateString())]);
      setError(undefined);
    }
  }

  const showRecipePicker = choreTitleIsDinner(title);

  function handleTitleChange(nextTitle: string, templateEffort: number | null) {
    setTitle(nextTitle);
    if (templateEffort != null) {
      setEffortScore(String(templateEffort));
    }
  }

  function toggleWeekday(key: WeekdayKey) {
    setWeekdays((current) =>
      current.includes(key)
        ? current.filter((day) => day !== key)
        : [...current, key],
    );
  }

  function handleSubmit(formData: FormData) {
    setError(undefined);
    formData.set("title", title.trim());
    formData.set("effortScore", effortScore);
    if (recipeId) formData.set("recipeId", recipeId);

    for (const key of weekdays) {
      formData.append("dates", getNextDateForWeekday(key, today));
    }

    startTransition(async () => {
      const result = await createChore(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSuccess();
    });
  }

  const selectedLabels = weekdays
    .slice()
    .sort(
      (a, b) =>
        getNextDateForWeekday(a, today).localeCompare(getNextDateForWeekday(b, today)),
    )
    .map((key) => formatUpcomingDayLabel(getNextDateForWeekday(key, today), today));

  return (
    <QuickAddSheet open={open} onClose={onClose} title="Add Chore" theme="chore">
      <form action={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <FieldLabel>What needs doing?</FieldLabel>
          <ChoreTemplateCombobox
            templates={choreTemplates}
            value={title}
            onChange={handleTitleChange}
          />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Who</FieldLabel>
          <Select name="username" required defaultValue={currentUsername}>
            {usernames.map((username) => (
              <option key={username} value={username}>
                {username}
              </option>
            ))}
          </Select>
        </div>

        {showRecipePicker ? (
          <div className="flex flex-col gap-2">
            <FieldLabel>Recipe</FieldLabel>
            {recipes.length === 0 ? (
              <p className="text-sm font-semibold text-ink/70">
                No recipes yet — add some under More → Recipes.
              </p>
            ) : (
              <Select
                name="recipeIdDisplay"
                value={recipeId}
                onChange={(event) => {
                  const id = event.target.value;
                  setRecipeId(id);
                  const recipe = recipes.find((entry) => String(entry.id) === id);
                  if (recipe) setEffortScore(String(recipe.effortScore));
                }}
              >
                <option value="">Pick a recipe…</option>
                {recipes.map((recipe) => (
                  <option key={recipe.id} value={recipe.id}>
                    {recipe.title}
                  </option>
                ))}
              </Select>
            )}
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <FieldLabel>When</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {weekdayKeys.map((key) => (
              <ChipButton
                key={key}
                selected={weekdays.includes(key)}
                onClick={() => toggleWeekday(key)}
              >
                {formatWeekdayLabel(key).slice(0, 3)}
              </ChipButton>
            ))}
          </div>
          {weekdays.length > 0 ? (
            <p className="text-sm font-semibold text-ink/70">
              {selectedLabels.join(" · ")}
            </p>
          ) : (
            <p className="text-sm font-semibold text-danger-dark">
              Pick at least one day.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Effort score</FieldLabel>
          <input
            name="effortScore"
            type="number"
            min={1}
            max={6}
            value={effortScore}
            onChange={(event) => setEffortScore(event.target.value)}
            required
            className="w-full rounded-md border-[3px] border-ink bg-lavender-light px-4 py-3 text-base font-medium text-ink outline-none focus:bg-lavender"
          />
        </div>

        <FormError message={error} />
        <SubmitButton
          label="Add chore"
          pending={pending}
          disabled={weekdays.length === 0 || !title.trim()}
        />
      </form>
    </QuickAddSheet>
  );
}
