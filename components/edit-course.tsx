"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ChevronLeft } from "lucide-react";
import { Plus, X, Play, MapPin, Download, Upload, Trash2, Save } from "lucide-react";
import type { Course, Result } from "@/lib/models";
import { courseToTrainingEvent } from "@/lib/utils";
import { STORAGE_COURSES, EXPORT_FILENAME_PREFIX } from "@/lib/constants";
import { RouteBadges } from "@/components/route-badges";

interface EditCourseProps {
  config: Course;
  onConfigChange: (config: Course) => void;
  onStartTraining: () => void;
  trainingHistory: Result[];
  onImportData: (data: { config?: Course; history?: Result[] }) => void;
  onBack?: () => void;
  onDelete?: () => void;
  onSave?: (config: Course) => void;
}

export function EditCourse({
  config,
  onConfigChange,
  onStartTraining,
  trainingHistory,
  onImportData,
  onBack,
  onDelete,
  onSave,
}: EditCourseProps) {
  // Find first available letter, starting with A (skip I)
  const getNextAvailableLetter = () => {
    for (let i = 65; i <= 90; i++) {
      // A-Z
      const letter = String.fromCharCode(i);
      if (letter === "I") continue; // Skip I
      if (!config.stairs.includes(letter)) {
        return letter;
      }
    }
    return "";
  };

  const [newStairwell, setNewStairwell] = useState(getNextAvailableLetter());
  const [activeTab, setActiveTab] = useState<"details" | "controls" | "routes" | "invalid-routes">("details");
  const [editingRoute, setEditingRoute] = useState<number | null>(null);
  const [editingInvalidRoute, setEditingInvalidRoute] = useState<number | null>(null);
  const [editingRouteValue, setEditingRouteValue] = useState("");
  const [editingInvalidRouteValue, setEditingInvalidRouteValue] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-save config changes to localStorage
  useEffect(() => {
    const timer = setTimeout(() => {
      let courses: Course[] = [];
      try {
        const savedCourses = localStorage.getItem(STORAGE_COURSES);
        if (savedCourses) courses = JSON.parse(savedCourses);
      } catch {
        // default to empty list
      }

      const existingIndex = courses.findIndex((c: Course) => c.id === config.id);
      if (existingIndex >= 0) {
        // Update existing course
        courses[existingIndex] = config;
      } else {
        // Add new course
        courses.unshift(config);
      }

      localStorage.setItem(STORAGE_COURSES, JSON.stringify(courses));
      // Notify parent component of save
      onSave?.(config);
    }, 500);
    return () => clearTimeout(timer);
  }, [config, onSave]);

  // Convert uppercase/lowercase to route with arrows
  const parseRouteToDisplay = (route: string) => {
    return route.split("").map((c) => {
      if (c === "-") return "-"; // Stay on same floor
      if (/[A-Z]/.test(c)) return c + "↑";
      if (/[a-z]/.test(c)) return c.toUpperCase() + "↓";
      return c;
    });
  };

  // Convert route with arrows to uppercase/lowercase
  const convertRouteToEdit = (route: string[]) => {
    return route
      .map((item) => {
        if (item === "-") return "-"; // Stay on same floor
        if (item.includes("↑")) return item.replace("↑", "").toUpperCase();
        if (item.includes("↓")) return item.replace("↓", "").toLowerCase();
        return item;
      })
      .join("");
  };

  const handleControlsChange = (value: string) => {
    // Allow empty string for clearing the field
    if (value === "") {
      onConfigChange({ ...config, controls: 0 });
      return;
    }
    const num = Number.parseInt(value, 10);
    if (!isNaN(num)) {
      onConfigChange({ ...config, controls: num });
    }
  };

  const addStairwell = () => {
    const letter = newStairwell.toUpperCase().trim();
    if (letter && letter.length === 1 && /[A-Z]/.test(letter) && !config.stairs.includes(letter)) {
      const updatedStairs = [...config.stairs, letter].sort();
      onConfigChange({
        ...config,
        stairs: updatedStairs,
      });

      // Find next available letter (skip I)
      let nextCharCode = letter.charCodeAt(0) + 1;
      let nextLetter = "";

      while (nextCharCode <= 90) {
        // 90 is 'Z'
        const candidate = String.fromCharCode(nextCharCode);
        // Skip I and already used letters (including the one just added)
        if (candidate !== "I" && !updatedStairs.includes(candidate)) {
          nextLetter = candidate;
          break;
        }
        nextCharCode++;
      }

      setNewStairwell(nextLetter);
    }
  };

  const removeStairwell = (letter: string) => {
    onConfigChange({
      ...config,
      stairs: config.stairs.filter((s) => s !== letter),
    });
  };

  const handleExport = () => {
    const trainingEvent = courseToTrainingEvent(config);

    // Build filename from date, event name, and course name
    const parts: string[] = [];
    if (config.eventDate) {
      parts.push(config.eventDate);
    }
    if (config.eventName) {
      parts.push(config.eventName.replace(/[/\\?%*:|"<>]/g, "-").trim());
    }
    if (config.courseName) {
      parts.push(config.courseName.replace(/[/\\?%*:|"<>]/g, "-").trim());
    }

    const filename =
      parts.length > 0 ? `${parts.join("-")}.json` : `${EXPORT_FILENAME_PREFIX}${new Date().toISOString().split("T")[0]}.json`;

    const blob = new Blob([JSON.stringify(trainingEvent, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportReport = () => {
    // Helper function to parse route to display format
    const parseRouteToDisplay = (route: string) => {
      return route.split("").map((c) => {
        if (c === "-") return "-"; // Stay on same floor
        if (/[A-Z]/.test(c)) return c + "↑";
        if (/[a-z]/.test(c)) return c.toUpperCase() + "↓";
        return c;
      });
    };

    // Build filename
    const parts: string[] = [];
    if (config.eventDate) {
      parts.push(config.eventDate);
    }
    if (config.eventName) {
      parts.push(config.eventName.replace(/[/\\?%*:|"<>]/g, "-").trim());
    }
    if (config.courseName) {
      parts.push(config.courseName.replace(/[/\\?%*:|"<>]/g, "-").trim());
    }

    const reportTitle =
      parts.length > 0 ? parts.join(" - ") : `IO Trainer Report - ${new Date().toISOString().split("T")[0]}`;
    const filename =
      parts.length > 0
        ? `${parts.join("-")}-report.pdf`
        : `io-trainer-report-${new Date().toISOString().split("T")[0]}.pdf`;

    // Create HTML content for the report
    let htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${reportTitle}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; }
    h1 { color: #1a1a1a; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; }
    h2 { color: #333; margin-top: 20px; }
    h3 { color: #666; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
    th { background-color: #f5f5f5; font-weight: bold; }
    .section { margin: 20px 0; page-break-inside: avoid; }
    .stairwell { display: inline-block; background-color: #e5e7eb; padding: 5px 10px; margin: 5px 5px 5px 0; border-radius: 4px; font-family: monospace; }
    .floor-positive { color: #dc2626; }
    .floor-negative { color: #2563eb; }
    .floor-zero { color: #666; }
    .route-badge { display: inline-block; padding: 4px 8px; margin: 2px 2px; border-radius: 4px; font-family: monospace; font-size: 12px; font-weight: 500; }
    .route-up { background-color: #ef4444; color: white; }
    .route-down { background-color: #3b82f6; color: white; }
    .route-flat { background-color: #d1d5db; color: #333; }
    .routes-cell { line-height: 2; }
  </style>
</head>
<body>
  <h1>${reportTitle}</h1>
`;

    // Course Details
    htmlContent += `<div class="section">
    <h2>Details</h2>
    <table>
      <tr><td><strong>Course Name:</strong></td><td>${config.courseName || "-"}</td></tr>
      <tr><td><strong>Event Name:</strong></td><td>${config.eventName || "-"}</td></tr>
      <tr><td><strong>Event Date:</strong></td><td>${config.eventDate || "-"}</td></tr>
      <tr><td><strong>Number of Controls:</strong></td><td>${config.controls}</td></tr>
      <tr><td><strong>Map URL:</strong></td><td>${
        config.mapUrl ? `<a href="${config.mapUrl}">${config.mapUrl}</a>` : "-"
      }</td></tr>
    </table>
  </div>`;

    // Stairs
    htmlContent += `<div class="section">
    <h2>Stairs</h2>
    <div>${config.stairs.map((s) => `<span class="stair">${s}</span>`).join("")}</div>
  </div>`;

    // Controls (Floor Numbers)
    if (config.floors && config.floors.length > 0) {
      htmlContent += `<div class="section">
    <h2>Controls</h2>
    <table>
      <thead>
        <tr><th>Point</th><th>Floor</th></tr>
      </thead>
      <tbody>
        <tr><td>Start</td><td>${config.floors[0] ?? "-"}</td></tr>`;

      for (let i = 0; i < config.controls; i++) {
        htmlContent += `<tr><td>Control ${i + 1}</td><td>${config.floors[i + 1] ?? "-"}</td></tr>`;
      }

      htmlContent += `<tr><td>Finish</td><td>${config.floors[config.controls + 1] ?? "-"}</td></tr>
      </tbody>
    </table>
  </div>`;
    }

    // Valid Routes
    if (config.validRoutes) {
      htmlContent += `<div class="section">
    <h2>Valid Routes</h2>
    <table>
      <thead>
        <tr><th>Leg</th><th>Floor Changes</th><th>Valid Routes</th></tr>
      </thead>
      <tbody>`;

      for (let i = 0; i < config.validRoutes.length; i++) {
        const legTitle =
          i === 0 ? "Start → 1" : i === config.controls ? `${config.controls} → Finish` : `${i} → ${i + 1}`;
        const routes = config.validRoutes[i] || [];

        let floorChangeStr = "-";
        if (config.floors && config.floors.length > i + 1) {
          const startFloor = config.floors[i];
          const endFloor = config.floors[i + 1];
          if (typeof startFloor === "number" && typeof endFloor === "number") {
            const change = endFloor - startFloor;
            const className = change > 0 ? "floor-positive" : change < 0 ? "floor-negative" : "floor-zero";
            floorChangeStr = `<span class="${className}">${change}</span>`;
          }
        }

        // Format routes with colored badges
        let routesHtml = "";
        const validRoutes = routes.filter((r) => r.route.trim().length > 0);

        if (validRoutes.length === 0) {
          routesHtml = '<span style="color: #999;">-</span>';
        } else {
          routesHtml = validRoutes
            .map((route) => {
              const displayItems = parseRouteToDisplay(route.route);
              return displayItems
                .map((item) => {
                  if (item === "-") {
                    return `<span class="route-badge route-flat">${item}</span>`;
                  } else if (item.includes("↑")) {
                    return `<span class="route-badge route-up">${item}</span>`;
                  } else if (item.includes("↓")) {
                    return `<span class="route-badge route-down">${item}</span>`;
                  }
                  return `<span class="route-badge">${item}</span>`;
                })
                .join("");
            })
            .join("<br/>");
        }

        htmlContent += `<tr><td>${legTitle}</td><td>${floorChangeStr}</td><td class="routes-cell">${routesHtml}</td></tr>`;
      }

      htmlContent += `</tbody>
    </table>
  </div>`;
    }

    htmlContent += `
  <footer style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; text-align: center; font-size: 12px; color: #999;">
    Generated by Indoor Orienteering Training App on ${new Date().toLocaleString()}
  </footer>
</body>
</html>`;

    // Create and download the HTML as a printable document
    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.replace(".pdf", ".html");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    // Optionally open in new window for printing
    setTimeout(() => {
      const printWindow = window.open(url, "_blank");
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
        };
      }
    }, 100);
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        onImportData({
          config: data.config,
          history: data.history,
        });
      } catch (err) {
        console.error("Failed to import data", err);
        toast.error("Failed to import data. Please check the file format.");
      }
    };
    reader.readAsText(file);

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const trainingsForCourse = trainingHistory.filter((r) => r.courseId === config.id).length;

  // Calculate floor change for a leg
  const calculateFloorChange = (legIndex: number): number | null => {
    const floors = config.floors;
    if (!floors || floors.length < config.controls + 2) return null;

    const startFloor = floors[legIndex];
    const endFloor = floors[legIndex + 1];

    // Skip if either floor is empty, undefined, or not a number
    if (
      startFloor === undefined ||
      startFloor === null ||
      endFloor === undefined ||
      endFloor === null ||
      typeof startFloor !== "number" ||
      typeof endFloor !== "number"
    ) {
      return null;
    }

    return endFloor - startFloor;
  };

  // Calculate floor change from a route string
  const calculateRouteFloorChange = (route: string): number => {
    let change = 0;
    for (const char of route) {
      if (char === "-") continue; // No change
      if (/[A-Z]/.test(char)) change++; // Stair up
      if (/[a-z]/.test(char)) change--; // Stair down
    }
    return change;
  };

  // Check if route is valid for a leg (matches floor change if defined)
  const isRouteValid = (route: string, legIndex: number): boolean => {
    const expectedChange = calculateFloorChange(legIndex);
    if (expectedChange === null) return true; // No floor info defined

    const routeChange = calculateRouteFloorChange(route);
    return routeChange === expectedChange;
  };

  // Handle back button - changes are applied immediately
  const handleBackClick = () => {
    onBack?.();
  };

  return (
    <div className="flex-1 p-4 md:p-8 max-w-2xl mx-auto w-full">
      <div className="flex items-center justify-between mb-6">
        {onBack && (
          <Button onClick={handleBackClick} variant="ghost" size="sm">
            <ChevronLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        )}
        <h1 className="text-2xl md:text-3xl font-bold flex-1 text-right">Edit Course</h1>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b">
        <button
          onClick={() => setActiveTab("details")}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === "details"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Details
        </button>
        <button
          onClick={() => setActiveTab("controls")}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === "controls"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Controls
        </button>
        <button
          onClick={() => setActiveTab("routes")}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === "routes"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Valid routes
        </button>
        <button
          onClick={() => setActiveTab("invalid-routes")}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === "invalid-routes"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Invalid routes
        </button>
      </div>

      {/* Tab Content */}
      <div className="space-y-6 mb-6">
        {/* Course Details Tab */}
        {activeTab === "details" && (
          <>
            <div className="space-y-2">
              <Label htmlFor="event-name" className="text-sm font-medium">
                Event Name
              </Label>
              <Input
                id="event-name"
                type="text"
                placeholder="e.g., Weekly Training"
                value={config.eventName || ""}
                onChange={(e) => onConfigChange({ ...config, eventName: e.target.value })}
                className="text-base bg-secondary border-border"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="course-name" className="text-sm font-medium">
                Course Name
              </Label>
              <Input
                id="course-name"
                type="text"
                placeholder="e.g., Beginner, Advanced"
                value={config.courseName || ""}
                onChange={(e) => onConfigChange({ ...config, courseName: e.target.value })}
                className="text-base bg-secondary border-border"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="map-url" className="text-sm font-medium">
                Map (url)
              </Label>
              <Input
                id="map-url"
                type="url"
                placeholder="https://example.com/map.pdf"
                value={config.mapUrl || ""}
                onChange={(e) => onConfigChange({ ...config, mapUrl: e.target.value })}
                className="text-base bg-secondary border-border"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="event-date" className="text-sm font-medium">
                Date
              </Label>
              <Input
                id="event-date"
                type="text"
                placeholder="e.g., 2025-05-15 or 2025"
                value={config.eventDate || ""}
                onChange={(e) => onConfigChange({ ...config, eventDate: e.target.value })}
                onBlur={(e) => {
                  if (!e.target.value) {
                    const today = new Date().toISOString().split("T")[0];
                    onConfigChange({ ...config, eventDate: today });
                  }
                }}
                className="text-base bg-secondary border-border"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="controls" className="text-sm font-medium">
                Number of Controls
              </Label>
              <Input
                id="controls"
                type="number"
                min={1}
                max={99}
                value={config.controls || ""}
                onChange={(e) => handleControlsChange(e.target.value)}
                className="text-lg font-mono bg-secondary border-border"
              />
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium\">Stairs</Label>

              {config.stairs.length > 0 ? (
                <div className="flex flex-wrap gap-2 mt-3">
                  {config.stairs.map((letter) => (
                    <Badge
                      key={letter}
                      variant="secondary"
                      className="text-base px-3 py-1.5 font-mono flex items-center gap-2"
                    >
                      {letter}
                      <button
                        onClick={() => removeStairwell(letter)}
                        className="hover:text-destructive transition-colors"
                        aria-label={`Remove stairwell ${letter}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Add stairs to define your route options</p>
              )}
              <div className="flex gap-2">
                <Input
                  placeholder="A-Z"
                  maxLength={1}
                  value={newStairwell}
                  onChange={(e) => setNewStairwell(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && addStairwell()}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-20 text-center text-lg font-mono uppercase bg-secondary border-border"
                />
                <Button
                  onClick={addStairwell}
                  variant="secondary"
                  size="icon"
                  disabled={!newStairwell || config.stairs.includes(newStairwell.toUpperCase())}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        )}

        {/* Controls Tab */}
        {activeTab === "controls" && config.controls > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Define floor/level for each control, this can be used for validation of routes.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2 text-sm font-medium">Point</th>
                    <th className="text-left p-2 text-sm font-medium">Floor</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b">
                    <td className="p-2 text-sm">Start</td>
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={config.floors?.[0] ?? ""}
                          onChange={(e) => {
                            const floors = [...(config.floors || Array(config.controls + 2).fill(undefined))];
                            floors[0] =
                              e.target.value !== "" ? Number.parseInt(e.target.value, 10) : (undefined as any);
                            onConfigChange({ ...config, floors });
                          }}
                          className="w-20 text-center bg-secondary"
                        />
                        <div className="flex gap-1">
                          {[0, 1, 2, 3, 4, 5, 6].map((floor) => (
                            <button
                              key={floor}
                              onClick={() => {
                                const floors = [...(config.floors || Array(config.controls + 2).fill(undefined))];
                                floors[0] = floor;
                                onConfigChange({ ...config, floors });
                              }}
                              className={`w-8 h-8 rounded text-sm font-medium transition-colors ${
                                config.floors?.[0] === floor
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-secondary text-foreground hover:bg-secondary/80"
                              }`}
                            >
                              {floor}
                            </button>
                          ))}
                        </div>
                      </div>
                    </td>
                  </tr>
                  {Array.from({ length: config.controls }, (_, i) => (
                    <tr key={i} className="border-b">
                      <td className="p-2 text-sm">{i + 1}</td>
                      <td className="p-2">
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            value={config.floors?.[i + 1] ?? ""}
                            onChange={(e) => {
                              const floors = [...(config.floors || Array(config.controls + 2).fill(undefined))];
                              floors[i + 1] =
                                e.target.value !== "" ? Number.parseInt(e.target.value, 10) : (undefined as any);
                              onConfigChange({ ...config, floors });
                            }}
                            className="w-20 text-center bg-secondary"
                          />
                          <div className="flex gap-1">
                            {[0, 1, 2, 3, 4, 5, 6].map((floor) => (
                              <button
                                key={floor}
                                onClick={() => {
                                  const floors = [...(config.floors || Array(config.controls + 2).fill(undefined))];
                                  floors[i + 1] = floor;
                                  onConfigChange({ ...config, floors });
                                }}
                                className={`w-8 h-8 rounded text-sm font-medium transition-colors ${
                                  config.floors?.[i + 1] === floor
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-secondary text-foreground hover:bg-secondary/80"
                                }`}
                              >
                                {floor}
                              </button>
                            ))}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="p-2 text-sm">Finish</td>
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={config.floors?.[config.controls + 1] ?? ""}
                          onChange={(e) => {
                            const floors = [...(config.floors || Array(config.controls + 2).fill(undefined))];
                            floors[config.controls + 1] =
                              e.target.value !== "" ? Number.parseInt(e.target.value, 10) : (undefined as any);
                            onConfigChange({ ...config, floors });
                          }}
                          className="w-20 text-center bg-secondary"
                        />
                        <div className="flex gap-1">
                          {[0, 1, 2, 3, 4, 5, 6].map((floor) => (
                            <button
                              key={floor}
                              onClick={() => {
                                const floors = [...(config.floors || Array(config.controls + 2).fill(undefined))];
                                floors[config.controls + 1] = floor;
                                onConfigChange({ ...config, floors });
                              }}
                              className={`w-8 h-8 rounded text-sm font-medium transition-colors ${
                                config.floors?.[config.controls + 1] === floor
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-secondary text-foreground hover:bg-secondary/80"
                              }`}
                            >
                              {floor}
                            </button>
                          ))}
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Valid Routes Tab */}
        {activeTab === "routes" && config.controls > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Define valid routes for each leg (multiple routes separated by comma). Uppercase letter = stair up,
              lowercase letter = stair down, "-" = same floor. Each route must be followed by a space and the route
              length in meters (e.g. 'A 35', '- 50', 'Ab 120'). Leave empty to allow any route.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2 text-sm font-medium">Leg</th>
                    <th className="text-left p-2 text-sm font-medium">Floor Changes</th>
                    <th className="text-left p-2 text-sm font-medium">Valid Routes</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: config.controls + 1 }, (_, i) => {
                    const legTitle =
                      i === 0 ? "Start → 1" : i === config.controls ? `${config.controls} → Finish` : `${i} → ${i + 1}`;
                    // Format routes as "route length" (e.g., "Ab 48,- 30,BA 55")
                    const routesString =
                      config.validRoutes?.[i]?.map((r) => (r.length ? `${r.route} ${r.length}` : r.route)).join(",") ||
                      "";
                    const isEditing = editingRoute === i;
                    const expectedFloorChange = calculateFloorChange(i);

                    // Helper to parse routes from string
                    const parseRoutesFromString = (value: string) => {
                      return value.split(",").map((r) => {
                        const trimmed = r.trim();
                        const match = trimmed.match(/^([^\s]+)(?:\s+(\d+))?$/);
                        if (match) {
                          const route = match[1];
                          const length = match[2] ? parseInt(match[2], 10) : undefined;
                          return { route, length };
                        }
                        return { route: trimmed };
                      });
                    };

                    return (
                      <tr key={i} className="border-b">
                        <td className="p-2 text-sm font-medium whitespace-nowrap">{legTitle}</td>
                        <td className="p-2 text-sm">
                          <span className="font-mono font-semibold">
                            {expectedFloorChange !== null ? expectedFloorChange : "—"}
                          </span>
                        </td>
                        <td className="p-2">
                          {isEditing ? (
                            <div className="flex gap-2">
                              <Input
                                type="text"
                                value={editingRouteValue}
                                onChange={(e) => {
                                  setEditingRouteValue(e.target.value);
                                  const validRoutes = [...(config.validRoutes || Array(config.controls + 1).fill([]))];
                                  validRoutes[i] = parseRoutesFromString(e.target.value);
                                  onConfigChange({ ...config, validRoutes });
                                }}
                                onBlur={() => setEditingRoute(null)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === "Escape") {
                                    setEditingRoute(null);
                                  }
                                }}
                                className="font-mono bg-secondary"
                                placeholder="e.g., Ab 48,- 30,BA 55"
                                autoFocus
                              />
                            </div>
                          ) : (
                            <div
                              onClick={() => {
                                setEditingRouteValue(routesString);
                                setEditingRoute(i);
                              }}
                              className="cursor-pointer hover:bg-secondary/50 p-2 rounded min-h-[2rem] flex flex-col gap-2"
                            >
                              {config.validRoutes?.[i]?.length ? (
                                config.validRoutes[i].map((route, idx) => {
                                  const routeValid = isRouteValid(route.route.trim(), i);
                                  const displayRoute = route.route.trim();
                                  return (
                                    <div key={idx} className="flex gap-1 items-center">
                                      {displayRoute ? (
                                        <>
                                          <RouteBadges route={displayRoute} size="xs" />
                                          {route.length !== undefined && route.length > 0 && (
                                            <span className="text-xs text-muted-foreground ml-1">{route.length}m</span>
                                          )}
                                          {!routeValid && expectedFloorChange !== null && (
                                            <span className="text-xs text-red-500 font-semibold">✗</span>
                                          )}
                                        </>
                                      ) : null}
                                    </div>
                                  );
                                })
                              ) : (
                                <span className="text-muted-foreground text-sm">Click to edit</span>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "controls" && config.controls === 0 && (
          <p className="text-sm text-muted-foreground">Set the number of controls in the Course details tab first.</p>
        )}

        {activeTab === "routes" && config.controls === 0 && (
          <p className="text-sm text-muted-foreground">Set the number of controls in the Course details tab first.</p>
        )}

        {activeTab === "invalid-routes" && config.controls > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Define invalid routes for each leg (multiple routes separated by comma). These are routes that have been
              verified and found invalid. They will show as "Invalid" (not "Unverified") in the results. Uppercase
              letter = stair up, lowercase letter = stair down, "-" = same floor.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2 text-sm font-medium">Leg</th>
                    <th className="text-left p-2 text-sm font-medium">Invalid Routes</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: config.controls + 1 }, (_, i) => {
                    const legTitle =
                      i === 0 ? "Start → 1" : i === config.controls ? `${config.controls} → Finish` : `${i} → ${i + 1}`;
                    // Format routes as "route length" (e.g., "Ab 48,- 30,BA 55")
                    const routesString =
                      config.invalidRoutes?.[i]
                        ?.map((r) => (r.length ? `${r.route} ${r.length}` : r.route))
                        .join(",") || "";
                    const isEditing = editingInvalidRoute === i;
                    const expectedFloorChange = calculateFloorChange(i);

                    // Helper to parse routes from string
                    const parseRoutesFromString = (value: string) => {
                      return value.split(",").map((r) => {
                        const trimmed = r.trim();
                        const match = trimmed.match(/^([^\s]+)(?:\s+(\d+))?$/);
                        if (match) {
                          const route = match[1];
                          const length = match[2] ? parseInt(match[2], 10) : undefined;
                          return { route, length };
                        }
                        return { route: trimmed };
                      });
                    };

                    return (
                      <tr key={i} className="border-b">
                        <td className="p-2 text-sm font-medium">{legTitle}</td>
                        <td className="p-2">
                          {isEditing ? (
                            <div className="flex gap-2">
                              <Input
                                type="text"
                                value={editingInvalidRouteValue}
                                onChange={(e) => {
                                  setEditingInvalidRouteValue(e.target.value);
                                  const invalidRoutes = [
                                    ...(config.invalidRoutes || Array(config.controls + 1).fill([])),
                                  ];
                                  invalidRoutes[i] = parseRoutesFromString(e.target.value);
                                  onConfigChange({ ...config, invalidRoutes });
                                }}
                                onBlur={() => setEditingInvalidRoute(null)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === "Escape") {
                                    setEditingInvalidRoute(null);
                                  }
                                }}
                                className="font-mono bg-secondary"
                                placeholder="e.g., Ab 48,- 30,BA 55"
                                autoFocus
                              />
                            </div>
                          ) : (
                            <div
                              onClick={() => {
                                setEditingInvalidRouteValue(routesString);
                                setEditingInvalidRoute(i);
                              }}
                              className="cursor-pointer hover:bg-secondary/50 p-2 rounded min-h-[2rem] flex flex-col gap-2"
                            >
                              {config.invalidRoutes?.[i]?.length ? (
                                config.invalidRoutes[i].map((route, idx) => {
                                  const routeValid = isRouteValid(route.route.trim(), i);
                                  const displayRoute = route.route.trim();
                                  return (
                                    <div key={idx} className="flex gap-1 items-center">
                                      {displayRoute ? (
                                        <>
                                          <RouteBadges route={displayRoute} size="xs" />
                                          {route.length !== undefined && route.length > 0 && (
                                            <span className="text-xs text-muted-foreground ml-1">{route.length}m</span>
                                          )}
                                          {!routeValid && expectedFloorChange !== null && (
                                            <span className="text-xs text-red-500 font-semibold">✗</span>
                                          )}
                                        </>
                                      ) : null}
                                    </div>
                                  );
                                })
                              ) : (
                                <span className="text-muted-foreground text-sm">Click to edit</span>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "invalid-routes" && config.controls === 0 && (
          <p className="text-sm text-muted-foreground">Set the number of controls in the Course details tab first.</p>
        )}
      </div>

      <div className="mt-8"></div>


      {/* Data management link */}
      <div className="flex justify-center gap-4 mt-4 text-sm flex-wrap">
        <button
          onClick={handleExport}
          className="text-muted-foreground hover:text-foreground underline transition-colors"
        >
          Export JSON
        </button>
        <span className="text-muted-foreground">|</span>
        <button
          onClick={handleExportReport}
          className="text-muted-foreground hover:text-foreground underline transition-colors"
        >
          Export Report
        </button>
        {onDelete && (
          <>
            <span className="text-muted-foreground">|</span>
            <button onClick={() => setDeleteDialogOpen(true)} className="text-destructive hover:text-red-600 underline transition-colors">
              Delete Course
            </button>
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete course?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete this course and all its training results. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={onDelete}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>
    </div>
  );
}
