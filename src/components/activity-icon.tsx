import Image from "next/image";
import { resolveActivityIcon } from "@/lib/activity-icons";

type ActivityIconProps = {
  icon: string;
  size?: number;
  className?: string;
};

export function ActivityIcon({ icon, size = 48, className }: ActivityIconProps) {
  const resolved = resolveActivityIcon(icon);

  return (
    <Image
      src={resolved.src}
      alt={resolved.label}
      width={size}
      height={size}
      className={`inline-block shrink-0 object-contain ${className ?? ""}`}
    />
  );
}
