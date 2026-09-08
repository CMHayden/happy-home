import { CalendarPage } from "@/components/calendar-page";

type PageProps = {
  searchParams: Promise<{ date?: string; week?: string }>;
};

export default function Page(props: PageProps) {
  return <CalendarPage {...props} />;
}
