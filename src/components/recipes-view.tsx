"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeRecipe, saveRecipe } from "@/app/actions/recipes";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import type { Recipe } from "@/lib/recipe-types";

type RecipesViewProps = {
  recipes: Recipe[];
};

export function RecipesView({ recipes }: RecipesViewProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<Recipe | "new" | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className={metaLabel}>Meals</p>
          <h1 className={`${sectionHeading} text-2xl`}>Recipes</h1>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className={`rounded-lg border-[3px] border-ink bg-yellow px-4 py-2 text-sm font-extrabold tracking-wide text-ink uppercase ${pressable}`}
        >
          Add recipe
        </button>
      </header>

      {recipes.length === 0 ? (
        <p className={`bg-surface px-4 py-4 text-sm font-semibold text-muted ${chunkyCard}`}>
          No recipes yet. Add your first meal idea.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {recipes.map((recipe) => (
            <li key={recipe.id}>
              <article className={`bg-surface p-4 ${chunkyCard}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg tracking-wide text-ink uppercase">
                      {recipe.title}
                    </h2>
                    <p className="mt-1 text-sm font-semibold text-ink/70">
                      EV {recipe.effortScore} · {recipe.ingredients.length} ingredients
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(recipe)}
                    className="rounded-md border-2 border-ink bg-lavender-light px-3 py-1 text-xs font-extrabold tracking-wide text-ink uppercase"
                  >
                    Edit
                  </button>
                </div>
                <p className="mt-3 text-sm font-semibold text-ink/80 line-clamp-3 whitespace-pre-wrap">
                  {recipe.instructions}
                </p>
              </article>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <RecipeEditor
          recipe={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function RecipeEditor({
  recipe,
  onClose,
  onSaved,
}: {
  recipe: Recipe | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function handleSave(formData: FormData) {
    setError(undefined);
    startTransition(async () => {
      const result = await saveRecipe(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved();
    });
  }

  function handleDelete() {
    if (!recipe || !window.confirm(`Delete "${recipe.title}"?`)) return;
    const formData = new FormData();
    formData.set("id", String(recipe.id));
    startTransition(async () => {
      await removeRecipe(formData);
      onSaved();
    });
  }

  return (
    <div className="fixed inset-0 z-[70] flex flex-col justify-end">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div className="relative mx-auto max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-xl border-[3px] border-b-0 border-ink bg-background px-5 py-5 shadow-[0_-4px_0_#0B0B0B]">
        <h2 className="font-display text-xl tracking-tight text-ink uppercase">
          {recipe ? "Edit recipe" : "New recipe"}
        </h2>
        <form action={handleSave} className="mt-4 flex flex-col gap-4">
          {recipe ? <input type="hidden" name="id" value={recipe.id} /> : null}
          <Field label="Title">
            <input
              name="title"
              required
              defaultValue={recipe?.title ?? ""}
              className={inputClass}
              placeholder="Chicken stir fry"
            />
          </Field>
          <Field label="Effort score">
            <input
              name="effortScore"
              type="number"
              min={1}
              max={6}
              required
              defaultValue={recipe?.effortScore ?? 3}
              className={inputClass}
            />
          </Field>
          <Field label="Ingredients (one per line)">
            <textarea
              name="ingredients"
              required
              rows={5}
              defaultValue={recipe?.ingredients.join("\n") ?? ""}
              className={`${inputClass} resize-none`}
              placeholder={"Chicken breast\nSoy sauce\nRice"}
            />
          </Field>
          <Field label="How to make it">
            <textarea
              name="instructions"
              required
              rows={6}
              defaultValue={recipe?.instructions ?? ""}
              className={`${inputClass} resize-none`}
              placeholder="Steps to cook..."
            />
          </Field>
          {error ? <p className="text-sm font-semibold text-danger-dark">{error}</p> : null}
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg border-[3px] border-ink bg-yellow px-4 py-3 text-sm font-extrabold tracking-wide text-ink uppercase disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save recipe"}
          </button>
          {recipe ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={pending}
              className="rounded-lg border-[3px] border-ink bg-danger px-4 py-3 text-sm font-extrabold tracking-wide text-ink uppercase disabled:opacity-60"
            >
              Delete recipe
            </button>
          ) : null}
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-xs font-extrabold tracking-wide text-ink/70 uppercase">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-md border-[3px] border-ink bg-surface px-4 py-3 text-base font-medium text-ink outline-none focus:bg-yellow-light";
