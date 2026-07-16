export type Phase = "courses" | "course-details" | "define" | "training" | "results" | "all-results" | "qr" | "about" | "statistics";

export interface Route {
  route: string;
  length?: number;
  difficulty?: number;
}

export interface Course {
  id: string;
  eventName?: string;
  eventDate?: string;
  courseName?: string;
  country?: string;
  controls: number;
  mapUrl?: string;
  eventUrl?: string;
  eventImageUrl?: string;
  stairs: string[];
  floors?: number[];
  validRoutes?: Route[][];
  invalidRoutes?: Route[][];
  classNames?: string[];
  updatedAt?: string;
  starred?: boolean;
}

export interface TrainingRoute {
  route: string;
  length?: number;
}

export interface TrainingCourse {
  id: string;
  courseName?: string;
  controls: number;
  mapUrl?: string;
  stairs: string[];
  floors?: number[];
  validRoutes?: TrainingRoute[][];
  classNames?: string[];
}

export interface TrainingEvent {
  id: string;
  eventName: string;
  eventDate: string;
  country: string;
  stairs: string[];
  courses: TrainingCourse[];
  mapUrl?: string;
  eventUrl?: string;
  eventImageUrl?: string;
  exportTime?: string;
}

export interface LegResult {
  route: string;
  thinkingTime: number;
  pauseTime?: number;
  invalidAttempts?: number;
}

export interface Result {
  legs: LegResult[];
  courseId: string;
  date: string;
  runnerName?: string;
}

export class CourseModel {
  static migrate(config: any): Course {
    const migrated: Course = { ...config };

    // Backwards compatibility: old "stairwells" property
    if ((migrated as any).stairwells && !migrated.stairs) {
      migrated.stairs = (migrated as any).stairwells;
      delete (migrated as any).stairwells;
    }

    // Ensure stairs exists
    if (!migrated.stairs) {
      migrated.stairs = [];
    }

    // Migrate old string[][] validRoutes to Route[][] format
    if (migrated.validRoutes && migrated.validRoutes.length > 0) {
      migrated.validRoutes = migrated.validRoutes.map((leg: any[]) => {
        if (!Array.isArray(leg)) return [];
        return leg.map((route: any) => {
          // If already a Route object, return as-is
          if (typeof route === "object" && route !== null && "route" in route) {
            return route as Route;
          }
          // Migrate string to Route object
          return { route: String(route) } as Route;
        });
      });
    }

    // Migrate old string[][] invalidRoutes to Route[][] format
    if (migrated.invalidRoutes && migrated.invalidRoutes.length > 0) {
      migrated.invalidRoutes = migrated.invalidRoutes.map((leg: any[]) => {
        if (!Array.isArray(leg)) return [];
        return leg.map((route: any) => {
          // If already a Route object, return as-is
          if (typeof route === "object" && route !== null && "route" in route) {
            return route as Route;
          }
          // Migrate string to Route object
          return { route: String(route) } as Route;
        });
      });
    }

    return migrated;
  }

  static parseFloorsParam(floorsParam: string): number[] {
    // Accept comma, dot, or no separators (for single-digit floors)
    let parts: string[];
    if (floorsParam.includes(",")) {
      parts = floorsParam.split(",");
    } else if (floorsParam.includes(".")) {
      parts = floorsParam.split(".");
    } else {
      // No separators: treat each char as a floor (for single digits)
      parts = floorsParam.split("");
    }
    return parts.map(CourseModel.parseFloorValue).filter((v): v is number => v !== "");
  }

  static serializeFloors(floors?: Array<number | "">): string | null {
    if (!floors || floors.length === 0) return null;
    const hasValue = floors.some((f) => f !== undefined && f !== null && f !== "");
    if (!hasValue) return null;

    const floorsStr = floors.map((f) => (f === "" || f === undefined || f === null ? "" : f));
    const allSingleDigit = floorsStr.every((f) => f === "" || (typeof f === "number" && f >= 0 && f <= 9));
    return allSingleDigit ? floorsStr.join("") : floorsStr.join(",");
  }

  static parseRoutesParam(param: string): Route[][] {
    const legSeparator = param.includes(";") ? ";" : ".";
    return param.split(legSeparator).map((legRoutes) => {
      const routeSeparator = legRoutes.includes(",") ? "," : "~";
      return legRoutes
        .split(routeSeparator)
        .filter((r) => r.length > 0)
        .map((routeStr) => {
          // Parse "route length" format (e.g., "Ab 48" or just "Ab")
          const match = routeStr.trim().match(/^([^\s]+)(?:\s+(\d+))?$/);
          if (match) {
            const route = match[1];
            const length = match[2] ? parseInt(match[2], 10) : undefined;
            return { route, length } as Route;
          }
          // Fallback to just the route if regex doesn't match
          return { route: routeStr.trim() } as Route;
        });
    });
  }

  static serializeRoutes(routes?: Route[][]): string | null {
    if (!routes || routes.length === 0) return null;
    if (!routes.some((r) => r && r.length > 0)) return null;
    return routes
      .map((r) =>
        r
          ? r
              .map((route) => (route.length !== undefined ? `${route.route} ${route.length}` : route.route))
              .join(",")
              .replace(/,+$/, "")
          : "",
      )
      .join(";");
  }

  private static parseFloorValue(value: string): number | "" {
    if (value === "") return "";
    const num = Number.parseInt(value, 10);
    return Number.isNaN(num) ? "" : num;
  }
}

export class ResultModel {
  static createResult(legs: LegResult[], courseId: string, runnerName?: string): Result {
    return {
      legs,
      courseId,
      date: new Date().toISOString(),
      runnerName,
    };
  }

  static migrate(training: any): Result {
    const migrated: Result = { ...training };

    // Migrate legTime to thinkingTime
    if (migrated.legs) {
      migrated.legs = migrated.legs.map((leg: any) => {
        const migratedLeg = { ...leg };

        // If legTime exists but thinkingTime doesn't, migrate it
        if (migratedLeg.legTime !== undefined && migratedLeg.thinkingTime === undefined) {
          migratedLeg.thinkingTime = migratedLeg.legTime;
          delete migratedLeg.legTime;
        }

        // Migrate route from string[] to compact string
        if (Array.isArray(migratedLeg.route)) {
          migratedLeg.route = migratedLeg.route
            .map((item: string) => {
              if (item === "-") return "-";
              if (item.includes("↑")) return item.replace("↑", "").toUpperCase();
              if (item.includes("↓")) return item.replace("↓", "").toLowerCase();
              return item;
            })
            .join("");
        }

        // Cleanup deprecated fields
        delete (migratedLeg as any).legTitle;
        delete (migratedLeg as any).legLength;

        return migratedLeg;
      });
    }

    return migrated;
  }
}
