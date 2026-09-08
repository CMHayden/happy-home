"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { BottomNav } from "@/components/bottom-nav";
import type { ChoreTemplate } from "@/lib/chore-templates";
import { MoreMenu } from "@/components/more-menu";
import { AddActivityForm } from "./quick-add/add-activity-form";
import { AddChoreForm } from "./quick-add/add-chore-form";
import { AddEventForm } from "./quick-add/add-event-form";
import { AddNoteForm } from "./quick-add/add-note-form";
import { QuickAddMenu } from "./quick-add/quick-add-menu";
import type { Recipe } from "@/lib/recipe-types";

type QuickAddView = "closed" | "menu" | "chore" | "activity" | "event" | "note";

type AppShellProps = {
  children: ReactNode;
  usernames: string[];
  currentUsername: string;
  choreTemplates: ChoreTemplate[];
  recipes: Recipe[];
};

export function AppShell({
  children,
  usernames,
  currentUsername,
  choreTemplates,
  recipes,
}: AppShellProps) {
  const router = useRouter();
  const [view, setView] = useState<QuickAddView>("closed");
  const [moreOpen, setMoreOpen] = useState(false);

  function closeAll() {
    setView("closed");
    setMoreOpen(false);
  }

  function handleSuccess() {
    closeAll();
    router.refresh();
  }

  return (
    <>
      {children}
      <BottomNav
        onAdd={() => {
          setMoreOpen(false);
          setView("menu");
        }}
        onMore={() => {
          setView("closed");
          setMoreOpen(true);
        }}
      />
      {moreOpen ? <MoreMenu onClose={() => setMoreOpen(false)} /> : null}
      {view === "menu" ? (
        <QuickAddMenu onSelect={(type) => setView(type)} onClose={closeAll} />
      ) : null}
      <AddChoreForm
        open={view === "chore"}
        usernames={usernames}
        currentUsername={currentUsername}
        choreTemplates={choreTemplates}
        recipes={recipes}
        onClose={closeAll}
        onSuccess={handleSuccess}
      />
      <AddActivityForm open={view === "activity"} onClose={closeAll} onSuccess={handleSuccess} />
      <AddEventForm open={view === "event"} onClose={closeAll} onSuccess={handleSuccess} />
      <AddNoteForm open={view === "note"} onClose={closeAll} onSuccess={handleSuccess} />
    </>
  );
}
