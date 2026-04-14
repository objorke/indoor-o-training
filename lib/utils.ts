import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { LegResult, Route, Course, TrainingEvent, TrainingCourse, TrainingRoute, CourseModel } from "./models";
import { calculateRunningTime } from "./time-utils";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function generateGuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function routeToString(route: string[]): string {
  return route
    .map((item) => {
      if (item === "-") return "-";
      if (item.includes("↑")) return item.replace("↑", "").toUpperCase();
      if (item.includes("↓")) return item.replace("↓", "").toLowerCase();
      return item;
    })
    .join("");
}

export function stringToRoute(routeStr: string): string[] {
  if (!routeStr || routeStr === "-") return [];
  return routeStr.split("").map((char) => {
    if (/[A-Z]/.test(char)) return `${char}↑`;
    if (/[a-z]/.test(char)) return `${char.toUpperCase()}↓`;
    return char;
  });
}

export function findRouteLength(legIndex: number, route: string, validRoutes?: Route[][]): number {
  if (!validRoutes || !validRoutes[legIndex]) return 0;

  // Use compact string directly
  const searchStr = route === "" ? "-" : route;

  // Find matching route in validRoutes
  const legValidRoutes = validRoutes[legIndex];

  // Look for exact match first
  const match = legValidRoutes.find((r) => r.route === searchStr);

  if (match && typeof match.length === "number") {
    return match.length;
  }

  return 0;
}

export function calculateLegTotalTime(leg: LegResult, legIndex: number, validRoutes?: Route[][]): number {
  const length = findRouteLength(legIndex, leg.route, validRoutes);
  return (leg.thinkingTime || 0) + calculateRunningTime(length);
}

export function calculateTrainingTotalTime(legs: LegResult[], validRoutes?: Route[][]): number {
  return legs.reduce((total, leg, index) => total + calculateLegTotalTime(leg, index, validRoutes), 0);
}

export function courseToTrainingEvent(course: Course): TrainingEvent {
  const trainingCourse: TrainingCourse = {
    id: course.id,
    courseName: course.courseName,
    controls: course.controls,
    mapUrl: course.mapUrl,
    stairs: course.stairs,
    floors: course.floors,
    validRoutes: course.validRoutes as unknown as TrainingRoute[][],
  };
  
  return {
    id: crypto.randomUUID(),
    eventName: course.eventName || "",
    eventDate: course.eventDate || "",
    country: "", 
    stairs: course.stairs, 
    courses: [trainingCourse]
  };
}

export function trainingEventToCourses(event: TrainingEvent): Course[] {
  if (!event.courses) return [];
  
  return event.courses.map(tc => {
    // Determine stairs: course level > event level
    const stairs = (tc.stairs && tc.stairs.length > 0) ? tc.stairs : event.stairs;

    const course: Course = {
      id: tc.id || crypto.randomUUID(),
      eventName: event.eventName,
      eventDate: event.eventDate,
      courseName: tc.courseName,
      country: event.country,
      controls: tc.controls,
      mapUrl: tc.mapUrl ?? event.mapUrl,
      eventUrl: event.eventUrl,
      eventImageUrl: event.eventImageUrl,
      stairs: stairs || [],
      floors: tc.floors,
      validRoutes: tc.validRoutes as unknown as Route[][],
      invalidRoutes: [],
      classNames: tc.classNames,
      updatedAt: event.exportTime,
    };
    return course;
  });
}
