import { WallPage } from "@/components/wallpage/wall-page";
import { getWallpageData } from "@/lib/wallpage";

export default async function WallpageRoute() {
  const data = await getWallpageData();
  return <WallPage data={data} />;
}
