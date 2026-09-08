"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  addShoppingItem,
  removeShoppingItem,
  syncShoppingFromMeals,
  toggleShoppingItem,
} from "@/app/actions/shopping-list";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import type { ShoppingListItem } from "@/lib/shopping-list";

type UpcomingMeal = {
  choreId: number;
  mealDate: string;
  recipeId: number | null;
  recipeTitle: string;
  username: string;
};

type ShoppingListViewProps = {
  items: ShoppingListItem[];
  upcomingMeals: UpcomingMeal[];
};

export function ShoppingListView({ items, upcomingMeals }: ShoppingListViewProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const unchecked = items.filter((item) => !item.checked);
  const checked = items.filter((item) => item.checked);

  function handleSync() {
    startTransition(async () => {
      await syncShoppingFromMeals();
      router.refresh();
    });
  }

  function handleToggle(item: ShoppingListItem) {
    const formData = new FormData();
    formData.set("id", String(item.id));
    formData.set("checked", String(!item.checked));
    startTransition(async () => {
      await toggleShoppingItem(formData);
      router.refresh();
    });
  }

  function handleRemove(id: number) {
    const formData = new FormData();
    formData.set("id", String(id));
    startTransition(async () => {
      await removeShoppingItem(formData);
      router.refresh();
    });
  }

  function handleAddItem(formData: FormData) {
    startTransition(async () => {
      await addShoppingItem(formData);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className={metaLabel}>Groceries</p>
        <h1 className={`${sectionHeading} text-2xl`}>Shopping list</h1>
      </header>

      <button
        type="button"
        onClick={handleSync}
        disabled={pending}
        className={`rounded-lg border-[3px] border-ink bg-mint px-4 py-3 text-sm font-extrabold tracking-wide text-ink uppercase ${pressable} disabled:opacity-60`}
      >
        {pending ? "Syncing…" : "Add ingredients from upcoming meals"}
      </button>

      {upcomingMeals.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className={`${sectionHeading} text-sm`}>Upcoming meals</h2>
          <ul className="flex flex-col gap-2">
            {upcomingMeals.map((meal) => (
              <li
                key={meal.choreId}
                className={`bg-yellow-light px-4 py-3 text-sm font-semibold text-ink ${chunkyCard}`}
              >
                {meal.recipeTitle} · {meal.mealDate} · {meal.username}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form action={handleAddItem} className="flex gap-2">
        <input
          name="name"
          required
          placeholder="Add item…"
          className="min-w-0 flex-1 rounded-md border-[3px] border-ink bg-surface px-4 py-3 text-base font-medium text-ink outline-none focus:bg-mint-light"
        />
        <button
          type="submit"
          disabled={pending}
          className="shrink-0 rounded-lg border-[3px] border-ink bg-lavender px-4 py-2 text-sm font-extrabold tracking-wide text-ink uppercase"
        >
          Add
        </button>
      </form>

      <section className="flex flex-col gap-2">
        <h2 className={`${sectionHeading} text-sm`}>To buy ({unchecked.length})</h2>
        {unchecked.length === 0 ? (
          <p className={`bg-surface px-4 py-4 text-sm font-semibold text-muted ${chunkyCard}`}>
            Nothing on the list. Sync from meals or add items manually.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {unchecked.map((item) => (
              <ShoppingRow
                key={item.id}
                item={item}
                pending={pending}
                onToggle={() => handleToggle(item)}
                onRemove={() => handleRemove(item.id)}
              />
            ))}
          </ul>
        )}
      </section>

      {checked.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className={`${sectionHeading} text-sm`}>In the trolley</h2>
          <ul className="flex flex-col gap-2">
            {checked.map((item) => (
              <ShoppingRow
                key={item.id}
                item={item}
                pending={pending}
                onToggle={() => handleToggle(item)}
                onRemove={() => handleRemove(item.id)}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function ShoppingRow({
  item,
  pending,
  onToggle,
  onRemove,
}: {
  item: ShoppingListItem;
  pending: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  return (
    <li className={`flex items-center gap-3 bg-surface px-4 py-3 ${chunkyCard}`}>
      <button
        type="button"
        disabled={pending}
        onClick={onToggle}
        className={`flex size-8 shrink-0 items-center justify-center rounded-md border-[3px] border-ink ${
          item.checked ? "bg-mint" : "bg-surface"
        }`}
      >
        {item.checked ? "✓" : ""}
      </button>
      <div className="min-w-0 flex-1">
        <p
          className={`text-base font-bold text-ink ${
            item.checked ? "line-through opacity-60" : ""
          }`}
        >
          {item.name}
        </p>
        {item.mealDate ? (
          <p className="text-xs font-semibold text-ink/60">For {item.mealDate}</p>
        ) : null}
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={onRemove}
        className="text-xs font-extrabold tracking-wide text-ink/50 uppercase"
      >
        Remove
      </button>
    </li>
  );
}
