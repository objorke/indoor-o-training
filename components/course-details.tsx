"use client"

import { Button } from "@/components/ui/button";
import { Play, BarChart2, BarChart3, Pencil, Globe, Download, ChevronLeft } from "lucide-react";
import type { Course, Result } from "@/lib/models";
import * as Flags from "country-flag-icons/react/3x2";

type FlagComponent = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const COUNTRY_TO_CODE: Record<string, string> = {
  sweden: "SE", se: "SE",
  norway: "NO", no: "NO",
  finland: "FI", fi: "FI",
  denmark: "DK", dk: "DK",
  switzerland: "CH", ch: "CH",
  austria: "AT", at: "AT",
  germany: "DE", de: "DE",
  france: "FR", fr: "FR",
  "united kingdom": "GB", uk: "GB", gb: "GB",
  "united states": "US", usa: "US", us: "US",
  czechia: "CZ", "czech republic": "CZ", cz: "CZ",
  hungary: "HU", hu: "HU",
  latvia: "LV", lv: "LV",
  estonia: "EE", ee: "EE",
  lithuania: "LT", lt: "LT",
  spain: "ES", es: "ES",
  italy: "IT", it: "IT",
  belgium: "BE", be: "BE",
  netherlands: "NL", nl: "NL",
  poland: "PL", pl: "PL",
  russia: "RU", ru: "RU",
  ukraine: "UA", ua: "UA",
};

function CountryFlag({ country, className }: { country?: string; className?: string }) {
  if (!country) return null;
  const code = COUNTRY_TO_CODE[country.toLowerCase()];
  if (!code) return null;
  const Flag = (Flags as Record<string, FlagComponent>)[code];
  if (!Flag) return null;
  return <Flag className={className ?? "h-4 w-auto rounded-sm shrink-0"} />;
}


interface CourseDetailsProps {
  course: Course;
  trainingHistory: Result[];
  onBack: () => void;
  onStartTraining: () => void;
  onViewResults: () => void;
  onEditCourse: () => void;
  onViewStatistics: () => void;
}

export function CourseDetails({
  course,
  trainingHistory,
  onBack,
  onStartTraining,
  onViewResults,
  onEditCourse,
  onViewStatistics,
}: CourseDetailsProps) {
  const courseName = course.courseName || `${course.controls} Controls`;
  const trainingCount = trainingHistory.length;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top bar */}
      <div className="flex items-center justify-between px-3 py-2 shrink-0">
        <Button onClick={onBack} variant="ghost" size="sm">
          <ChevronLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <div className="flex items-center gap-1">
          {course.eventUrl && (
            <Button variant="ghost" size="icon" onClick={() => window.open(course.eventUrl, "_blank")} title="Event page">
              <Globe className="w-5 h-5" />
            </Button>
          )}
          {course.mapUrl && (
            <Button variant="ghost" size="icon" onClick={() => window.open(course.mapUrl, "_blank")} title="Download map">
              <Download className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Event image */}
      {course.eventImageUrl && (
        <div className="w-full aspect-video max-h-72 overflow-hidden bg-muted shrink-0">
          <img
            src={course.eventImageUrl}
            alt={course.eventName ?? ""}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Content */}
      <div className="flex-1 flex flex-col max-w-4xl mx-auto w-full px-6 py-6 gap-8">
        {/* Event / course info */}
        <div className="space-y-1">
          {course.eventName && (
            <p className="text-sm text-muted-foreground flex items-center gap-1.5">
              {course.eventName}
              <CountryFlag country={course.country} className="h-[1em] w-auto shrink-0" />
            </p>
          )}
          <h1 className="text-2xl font-bold">{courseName}</h1>
          {course.eventDate && (
            <p className="text-sm text-muted-foreground">{course.eventDate}</p>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-3 mt-2">
          <Button size="lg" onClick={onStartTraining}>
            <Play className="w-5 h-5 mr-2" />
            Start training
          </Button>
          <Button variant="outline" onClick={onViewResults}>
            <BarChart3 className="w-4 h-4 mr-2" />
            {trainingCount > 0 ? `Show Results (${trainingCount})` : "Show Results"}
          </Button>
          <Button variant="outline" onClick={onEditCourse}>
            <Pencil className="w-4 h-4 mr-2" />
            Edit Course
          </Button>
          <Button variant="outline" onClick={onViewStatistics}>
            <BarChart2 className="w-4 h-4 mr-2" />
            Statistics
          </Button>
        </div>
      </div>
    </div>
  );
}
