import { Badge } from "@/components/ui/badge";

type BadgeSize = "xs" | "sm" | "lg";

function badgeClassName(isUp: boolean, isDown: boolean, size: BadgeSize): string {
  const color = isUp
    ? "bg-red-500/90 text-white"
    : isDown
      ? "bg-blue-500/90 text-white"
      : "bg-green-500/90 text-white";
  const sizing =
    size === "lg" ? "text-lg px-3 py-1" : size === "sm" ? "text-sm px-2 py-1" : "text-xs px-1.5 py-0.5";
  return `font-mono ${sizing} ${color}`;
}

interface RouteBadgesProps {
  /**
   * Either a string[] from leg.route (items like "A↑", "b↓")
   * or a route code string from validRoutes/invalidRoutes (like "Ab", "-")
   */
  route: string | string[];
  size?: BadgeSize;
}

/**
 * Renders route stair badges with consistent colour coding:
 *   up (↑)   → red
 *   down (↓) → blue
 *   same level (—) → green
 */
export function RouteBadges({ route, size = "sm" }: RouteBadgesProps) {
  // ── Array format (leg.route): items already contain "↑" / "↓" ──────────
  if (Array.isArray(route)) {
    if (route.length === 0) {
      return (
        <Badge variant="secondary" className={badgeClassName(false, false, size)}>
          —
        </Badge>
      );
    }
    return (
      <>
        {route.map((item, i) => {
          const isUp = item.includes("↑");
          const isDown = item.includes("↓");
          return (
            <Badge key={i} variant="secondary" className={badgeClassName(isUp, isDown, size)}>
              {item}
            </Badge>
          );
        })}
      </>
    );
  }

  // ── String format (route code): uppercase=up, lowercase=down, "-"=same ──
  if (route === "-" || route === "") {
    return (
      <Badge variant="secondary" className={badgeClassName(false, false, size)}>
        —
      </Badge>
    );
  }

  return (
    <>
      {route.split("").map((char, i) => {
        const isUp = /[A-Z]/.test(char);
        const isDown = /[a-z]/.test(char);
        return (
          <Badge key={i} variant="secondary" className={badgeClassName(isUp, isDown, size)}>
            {isUp ? char + "↑" : isDown ? char.toUpperCase() + "↓" : "—"}
          </Badge>
        );
      })}
    </>
  );
}
