import { WallPage } from "@/components/wallpage/wall-page";
import { getWallpageData } from "@/lib/wallpage";

/** DB-backed wall display — never prerender against an empty CI database. */
export const dynamic = "force-dynamic";

export default async function WallpageRoute() {
  const data = await getWallpageData();
  return <WallPage data={data} />;
}
