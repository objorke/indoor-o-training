"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ChevronLeft, Download, Upload, Brain, Footprints } from "lucide-react";
import type { Course, Result } from "@/lib/models";
import { calculateRunningTime } from "@/lib/time-utils";
import { calculateTrainingTotalTime, findRouteLength } from "@/lib/utils";
import { REPORT_FILENAME_PREFIX } from "@/lib/constants";
import { ConfirmImportDialog } from "@/components/confirm-import-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { XCircle } from "lucide-react";
import { ResultsChart } from "@/components/results-chart";

interface ResultsProps {
  courseConfig: Course;
  trainingHistory: Result[];
  onBack: () => void;
  onViewTrainingDetails: (training: Result) => void;
  onImportTrainings?: (trainings: Result[]) => void;
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const centiseconds = Math.floor((ms % 1000) / 10);
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}.${centiseconds
    .toString()
    .padStart(2, "0")}`;
}

function formatTimeShort(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Results({ courseConfig, trainingHistory, onBack, onViewTrainingDetails, onImportTrainings }: ResultsProps) {
  const [importDialogState, setImportDialogState] = useState<{
    isOpen: boolean;
    data: any;
    importCourseName: string;
    importControls: number;
    currentCourseName: string;
    currentControls: number;
  }>({
    isOpen: false,
    data: null,
    importCourseName: "",
    importControls: 0,
    currentCourseName: "",
    currentControls: 0,
  });

  const [errorDialogState, setErrorDialogState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
  }>({
    isOpen: false,
    title: "",
    message: "",
  });

  // Filter trainings for this course
  const filteredTrainings = trainingHistory.filter((training) => training.courseId === courseConfig.id);

  // Get the most recent training (first in the history array)
  const mostRecentTraining = filteredTrainings.length > 0 ? filteredTrainings[0] : null;

  const courseName =
    courseConfig.courseName || `${courseConfig.controls} Controls - Stairs ${courseConfig.stairs.join(", ")}`;

  // Get verification status for a training
  // Uses same algorithm as detailed-results.tsx
  const getTrainingVerificationStatus = (training: Result): "verified" | "disqualified" | "unverified" => {
    // First, check if the course has ANY valid routes defined
    const hasAnyValidRoutes = courseConfig.validRoutes?.some(
      (routes) => routes && routes.some((r) => r.route.trim().length > 0),
    );

    // If no valid routes defined on the course, all trainings are unverified
    if (!hasAnyValidRoutes) {
      return "unverified";
    }

    let hasVerified = false;
    let hasDisqualified = false;
    let hasUnverified = false;

    training.legs.forEach((leg, index) => {
      let routeStr = leg.route;

      // If route is empty (no stairs used), use "-" for comparison
      if (routeStr === "") {
        routeStr = "-";
      }

      const invalidRoutes = courseConfig.invalidRoutes?.[index] || [];

      // Check if in invalid routes first
      if (invalidRoutes.some((r) => r.route === routeStr)) {
        hasDisqualified = true;
        return;
      }

      // If no valid routes config defined for this leg at all, any route is valid
      if (!courseConfig.validRoutes || courseConfig.validRoutes[index] === undefined) {
        hasVerified = true;
        return;
      }

      const validRoutes = courseConfig.validRoutes[index];

      // If validRoutes array exists but is empty, cannot verify
      if (validRoutes.length === 0) {
        hasUnverified = true;
        return;
      }

      // Filter out empty strings from valid routes
      const validRoutesList = validRoutes.filter((r) => r.route.trim().length > 0);

      // If all entries are empty strings, cannot verify
      if (validRoutesList.length === 0) {
        hasUnverified = true;
        return;
      }

      // If no stairs selected (now "-"), valid only if any valid route is "-" or empty
      if (routeStr === "-") {
        if (validRoutesList.some((route) => route.route === "-" || route.route.trim() === "")) {
          hasVerified = true;
        } else {
          hasUnverified = true;
        }
        return;
      }

      // Check if current route matches any valid route
      if (validRoutesList.some((r) => r.route === routeStr)) {
        hasVerified = true;
      } else {
        hasUnverified = true;
      }
    });

    // Priority: disqualified > unverified > verified
    if (hasDisqualified) return "disqualified";
    if (hasUnverified) return "unverified";
    return "verified";
  };

  // Sort by verified status then total time
  const courseTrainings = [...filteredTrainings].sort((a, b) => {
    const statusA = getTrainingVerificationStatus(a);
    const statusB = getTrainingVerificationStatus(b);
    const isVerifiedA = statusA === "verified";
    const isVerifiedB = statusB === "verified";

    if (isVerifiedA && !isVerifiedB) return -1;
    if (!isVerifiedA && isVerifiedB) return 1;

    const timeA = calculateTrainingTotalTime(a.legs, courseConfig.validRoutes);
    const timeB = calculateTrainingTotalTime(b.legs, courseConfig.validRoutes);
    return timeA - timeB;
  });

  const handleExportJSON = () => {
    const exportData = {
      course: courseConfig,
      results: filteredTrainings,
      exportDate: new Date().toISOString(),
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    const filename = `${courseConfig.eventName || "course"}_${
      courseConfig.courseName || courseConfig.controls
    }_results.json`
      .replace(/[^a-z0-9_-]/gi, "_")
      .toLowerCase();
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e: Event) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!data.results || !Array.isArray(data.results)) {
          setErrorDialogState({
            isOpen: true,
            title: "Invalid File",
            message: "Invalid JSON format. Expected results array.",
          });
          return;
        }

        // Check if the course in the file matches the current course
        if (data.course && data.course.id !== courseConfig.id) {
          const courseName = data.course.courseName || data.course.controls + " Controls";
          const currentCourseName = courseConfig.courseName || courseConfig.controls + " Controls";

          // IDs don't match, check controls
          if (data.course.controls !== courseConfig.controls) {
            setErrorDialogState({
              isOpen: true,
              title: "Course Mismatch",
              message: `Imported file is for: ${courseName} (${data.course.controls} controls)\nCurrent course is: ${currentCourseName} (${courseConfig.controls} controls)\n\nCannot import results due to different number of controls.`,
            });
            return;
          }

          // Controls match, show confirmation dialog
          setImportDialogState({
            isOpen: true,
            data: data,
            importCourseName: courseName,
            importControls: data.course.controls,
            currentCourseName: currentCourseName,
            currentControls: courseConfig.controls,
          });
          return;
        }

        // ID matches (or no course data), proceed with import
        processImport(data);
      } catch (error) {
        setErrorDialogState({
          isOpen: true,
          title: "Import Error",
          message: "Error reading file: " + (error instanceof Error ? error.message : "Unknown error"),
        });
      }
    };
    input.click();
  };

  const processImport = (data: any) => {
    let matchingResults: Result[] = [];

    // If we're here from the dialog, we know controls match, so map everything
    if (data.course && data.course.id !== courseConfig.id) {
      matchingResults = data.results.map((training: Result) => ({
        ...training,
        courseId: courseConfig.id,
      }));
    } else {
      // Normal import, filter by ID
      matchingResults = data.results.filter((training: Result) => training.courseId === courseConfig.id);
    }

    if (matchingResults.length === 0) {
      if (data.results.length > 0) {
        setErrorDialogState({
          isOpen: true,
          title: "No Matching Results",
          message:
            "The training results in the imported file belong to a different course.\n\nPlease switch to the correct course to import these results.",
        });
      } else {
        setErrorDialogState({
          isOpen: true,
          title: "No Results",
          message: "No training results found in the imported file.",
        });
      }
      return;
    }

    onImportTrainings?.(matchingResults);
    setImportDialogState((prev) => ({ ...prev, isOpen: false }));
  };

  const handleExportReport = () => {
    // Parse route to display format
    const parseRouteToDisplay = (route: string) => {
      return route.split("").map((c) => {
        if (c === "-") return "-";
        if (/[A-Z]/.test(c)) return c + "↑";
        if (/[a-z]/.test(c)) return c.toUpperCase() + "↓";
        return c;
      });
    };

    // Build filename
    const parts: string[] = [];
    if (courseConfig.eventDate) {
      parts.push(courseConfig.eventDate);
    }
    if (courseConfig.eventName) {
      parts.push(courseConfig.eventName.replace(/[/\\?%*:|"<>]/g, "-").trim());
    }
    if (courseConfig.courseName) {
      parts.push(courseConfig.courseName.replace(/[/\\?%*:|"<>]/g, "-").trim());
    }

    const reportTitle =
      parts.length > 0 ? parts.join(" - ") : `Results Report - ${new Date().toISOString().split("T")[0]}`;
    const filename =
      parts.length > 0
        ? `${parts.join("-")}-report.html`
        : `${REPORT_FILENAME_PREFIX}${new Date().toISOString().split("T")[0]}.html`;

    // Create HTML content for the report
    let htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${reportTitle}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; color: #333; }
    h1 { color: #1a1a1a; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; margin-top: 30px; }
    h1:first-of-type { margin-top: 0; }
    h2 { color: #333; margin-top: 25px; font-size: 16px; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    th { background-color: #f0f0f0; border: 1px solid #ddd; padding: 10px; text-align: left; font-weight: bold; }
    td { border: 1px solid #ddd; padding: 10px; text-align: left; }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .monospace { font-family: monospace; }
    .badge { display: inline-block; padding: 4px 8px; margin: 2px 2px 2px 0; border-radius: 4px; font-family: monospace; font-size: 12px; font-weight: 500; }
    .badge-up { background-color: #ef4444; color: white; }
    .badge-down { background-color: #3b82f6; color: white; }
    .badge-flat { background-color: #d1d5db; color: #333; }
    .section { margin: 20px 0; page-break-inside: avoid; }
    footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; text-align: center; font-size: 12px; color: #999; }
  </style>
</head>
<body>
  <h1>${reportTitle}</h1>
`;

    // Table 1: Total Training Times
    htmlContent += `<div class="section">
    <h2>Total Training Times</h2>
    <table>
      <thead>
        <tr>
          <th>Rank</th>
          <th>Name</th>
          <th>Date</th>
          <th class="text-right">Time</th>
          <th class="text-right">Diff</th>
        </tr>
      </thead>
      <tbody>`;

    courseTrainings.forEach((training, index) => {
      const trainingTotalTime = calculateTrainingTotalTime(training.legs, courseConfig.validRoutes);
      const firstTrainingTotalTime = calculateTrainingTotalTime(courseTrainings[0].legs, courseConfig.validRoutes);
      const diff = index === 0 ? null : trainingTotalTime - firstTrainingTotalTime;
      const trainingDate = new Date(training.date).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      htmlContent += `<tr>
        <td class="text-center">${index + 1}</td>
        <td>${training.runnerName || "-"}</td>
        <td>${trainingDate}</td>
        <td class="text-right monospace">${formatTimeShort(trainingTotalTime)}</td>
        <td class="text-right monospace">${diff ? `+${formatTimeShort(diff)}` : "-"}</td>
      </tr>`;
    });

    htmlContent += `</tbody>
    </table>
  </div>`;

    // Table 2: Routes per Leg
    if (courseTrainings.length > 0 && courseTrainings[0].legs.length > 0) {
      htmlContent += `<div class="section">
    <h2>Routes</h2>
    <table>
      <thead>
        <tr>
          <th>Leg</th>
          <th>Valid Routes</th>`;

      courseTrainings.forEach((training) => {
        htmlContent += `<th class="text-center">${training.runnerName || "-"}</th>`;
      });

      htmlContent += `</tr>
      </thead>
      <tbody>`;

      const numLegs = courseConfig.controls + 1;
      for (let legIdx = 0; legIdx < numLegs; legIdx++) {
        const legTitle =
          legIdx === 0
            ? "Start → 1"
            : legIdx === courseConfig.controls
              ? `${courseConfig.controls} → Finish`
              : `${legIdx} → ${legIdx + 1}`;
        const validRoutes = courseConfig.validRoutes?.[legIdx] || [];

        htmlContent += `<tr>
          <td><strong>${legTitle}</strong></td>
          <td>`;

        if (validRoutes.length > 0) {
          htmlContent += validRoutes
            .map((route) => {
              const displayItems = parseRouteToDisplay(route.route);
              return displayItems
                .map((item) => {
                  if (item === "-") {
                    return `<span class="badge badge-flat">${item}</span>`;
                  } else if (item.includes("↑")) {
                    return `<span class="badge badge-up">${item}</span>`;
                  } else if (item.includes("↓")) {
                    return `<span class="badge badge-down">${item}</span>`;
                  }
                  return `<span class="badge">${item}</span>`;
                })
                .join("");
            })
            .join("<br/>");
        } else {
          htmlContent += "<span style='color: #999;'>-</span>";
        }

        htmlContent += `</td>`;

        courseTrainings.forEach((training) => {
          const chosenRoute = training.legs[legIdx]?.route || "";
          htmlContent += `<td class="text-center">`;
          if (chosenRoute.length > 0 && chosenRoute !== "-") {
            const displayItems = parseRouteToDisplay(chosenRoute);
            htmlContent += displayItems
              .map((item) => {
                const isUp = item.includes("↑");
                const isDown = item.includes("↓");
                return `<span class="badge ${isUp ? "badge-up" : isDown ? "badge-down" : "badge-flat"}">${item}</span>`;
              })
              .join("");
          } else {
            htmlContent += "-";
          }
          htmlContent += `</td>`;
        });

        htmlContent += `</tr>`;
      }

      htmlContent += `</tbody>
    </table>
  </div>`;
    }

    // Table 3: Leg Times per Person
    if (courseTrainings.length > 0 && courseTrainings[0].legs.length > 0) {
      htmlContent += `<div class="section">
    <h2>Split times</h2>
    <table>
      <thead>
        <tr>
          <th>Leg</th>`;

      courseTrainings.forEach((training) => {
        htmlContent += `<th class="text-center">${training.runnerName || "-"}</th>`;
      });

      htmlContent += `</tr>
      </thead>
      <tbody>`;

      const numLegs = courseConfig.controls + 1;
      for (let legIdx = 0; legIdx < numLegs; legIdx++) {
        const legTitle =
          legIdx === 0
            ? "Start → 1"
            : legIdx === courseConfig.controls
              ? `${courseConfig.controls} → Finish`
              : `${legIdx} → ${legIdx + 1}`;

        htmlContent += `<tr>
          <td><strong>${legTitle}</strong></td>`;

        // Find best time for this leg
        let bestLegTime = Infinity;
        courseTrainings.forEach((training) => {
          const legTime = training.legs[legIdx]?.thinkingTime || 0;
          if (legTime > 0 && legTime < bestLegTime) {
            bestLegTime = legTime;
          }
        });

        courseTrainings.forEach((training) => {
          const legTime = training.legs[legIdx]?.thinkingTime || 0;
          const isBest = legTime === bestLegTime && bestLegTime !== Infinity;
          const diff = legTime - bestLegTime;

          let cellContent = formatTimeShort(legTime);
          if (diff > 0 && bestLegTime !== Infinity) {
            cellContent += ` (+${formatTimeShort(diff)})`;
          }

          const style = isBest ? "color: #dc2626; font-weight: bold;" : "";
          htmlContent += `<td class="text-center monospace" style="${style}">${cellContent}</td>`;
        });

        htmlContent += `</tr>`;
      }

      // Total row
      htmlContent += `<tr style="background-color: #f0f0f0; font-weight: bold;">
        <td><strong>Total</strong></td>`;

      courseTrainings.forEach((training) => {
        htmlContent += `<td class="text-center monospace">${formatTimeShort(calculateTrainingTotalTime(training.legs, courseConfig.validRoutes))}</td>`;
      });

      htmlContent += `</tr>`;

      htmlContent += `</tbody>
    </table>
  </div>`;
    }

    htmlContent += `
  <footer>
    Generated by Indoor Orienteering Training App on ${new Date().toLocaleString()}
  </footer>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <Button onClick={onBack} variant="ghost" size="sm">
          <ChevronLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <h1 className="text-2xl md:text-3xl font-bold flex-1 text-right">Results</h1>
      </div>
      <div className="text-center mb-8">
        <p className="text-lg font-semibold text-primary mb-1">{courseName}</p>
        {courseConfig.eventName && <p className="text-muted-foreground">{courseConfig.eventName}</p>}
        {courseConfig.eventDate && <p className="text-sm text-muted-foreground mt-1">{courseConfig.eventDate}</p>}
      </div>

      {/* Results Table */}
      {courseTrainings.length > 0 ? (
        <div className="bg-card rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Rank</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Time</TableHead>
                <TableHead className="text-right">Diff</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courseTrainings.map((training, index) => {
                const isRecentTraining = mostRecentTraining && training.date === mostRecentTraining.date;
                const verificationStatus = getTrainingVerificationStatus(training);
                const isVerified = verificationStatus === "verified";

                // Calculate times
                const thinkingTime = training.legs.reduce((acc, leg) => acc + (leg.thinkingTime || 0), 0);
                const runningTime = training.legs.reduce(
                  (acc, leg) =>
                    acc +
                    calculateRunningTime(findRouteLength(training.legs.indexOf(leg), leg.route, courseConfig.validRoutes)),
                  0,
                );
                const totalTime = calculateTrainingTotalTime(training.legs, courseConfig.validRoutes);

                // Calculate Rank 1 times
                const rank1Training = courseTrainings[0];
                const rank1Thinking = rank1Training
                  ? rank1Training.legs.reduce((acc, leg) => acc + (leg.thinkingTime || 0), 0)
                  : 0;
                const rank1Running = rank1Training
                  ? rank1Training.legs.reduce(
                      (acc, leg) =>
                        acc +
                        calculateRunningTime(
                          findRouteLength(rank1Training.legs.indexOf(leg), leg.route, courseConfig.validRoutes),
                        ),
                      0,
                    )
                  : 0;
                const rank1Total = rank1Training ? calculateTrainingTotalTime(rank1Training.legs, courseConfig.validRoutes) : 0;

                // Calculate diffs
                const diffThinking = thinkingTime - rank1Thinking;
                const diffRunning = runningTime - rank1Running;
                const diffTotal = totalTime - rank1Total;

                return (
                  <TableRow
                    key={training.date}
                    className={`cursor-pointer hover:bg-muted/50 ${
                      isRecentTraining ? "bg-primary/10 hover:bg-primary/15" : ""
                    }`}
                    onClick={() => onViewTrainingDetails(training)}
                  >
                    <TableCell className="font-medium align-top py-3">{isVerified ? index + 1 : ""}</TableCell>
                    <TableCell className={`align-top py-3 ${!isVerified ? "text-red-500 font-medium" : ""}`}>
                      <div>{training.runnerName || "-"}</div>
                      {training.date && (
                        <div className="text-xs text-muted-foreground font-normal">
                          {(() => {
                            const d = new Date(training.date);
                            const yyyy = d.getFullYear();
                            const mm = String(d.getMonth() + 1).padStart(2, "0");
                            const dd = String(d.getDate()).padStart(2, "0");
                            const hh = String(d.getHours()).padStart(2, "0");
                            const min = String(d.getMinutes()).padStart(2, "0");
                            return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
                          })()}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono align-top py-3">
                      <div className="flex flex-col gap-1 items-end">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Brain className="w-3 h-3" /> {formatTimeShort(thinkingTime)}
                        </div>
                        <div
                          className={`flex items-center gap-1 text-xs ${!isVerified ? "text-red-500 font-bold" : "text-muted-foreground"}`}
                        >
                          <Footprints className="w-3 h-3" /> {formatTimeShort(runningTime)}
                        </div>
                        <div className={`font-bold text-sm ${!isVerified ? "text-red-500" : ""}`}>
                          {formatTimeShort(totalTime)}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-muted-foreground align-top py-3">
                      <div className="flex flex-col gap-1 items-end">
                        <div className="text-xs h-4 flex items-center">
                          {index === 0 ? "-" : `+${formatTimeShort(diffThinking)}`}
                        </div>
                        <div className="text-xs h-4 flex items-center">
                          {index === 0 ? "-" : `+${formatTimeShort(diffRunning)}`}
                        </div>
                        <div className="text-sm h-5 flex items-center">
                          {index === 0 ? "-" : `+${formatTimeShort(diffTotal)}`}
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No training results recorded for this course yet.</p>
        </div>
      )}

      {/* Results chart */}
      {courseTrainings.length >= 2 && (
        <div className="mt-8">
          <ResultsChart results={courseTrainings} course={courseConfig} />
        </div>
      )}

      {/* Export/Import buttons at bottom */}
      <div className="flex gap-2 justify-center mt-8 flex-wrap">
        {courseTrainings.length > 0 && (
          <>
            <Button onClick={handleExportReport} variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              Export Report
            </Button>
            <Button onClick={handleExportJSON} variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              Export JSON
            </Button>
          </>
        )}
        {onImportTrainings && (
          <Button onClick={handleImportJSON} variant="outline" size="sm">
            <Upload className="w-4 h-4 mr-2" />
            Import JSON results
          </Button>
        )}
      </div>

      <ConfirmImportDialog
        isOpen={importDialogState.isOpen}
        onClose={() => setImportDialogState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => processImport(importDialogState.data)}
        importCourseName={importDialogState.importCourseName}
        importControls={importDialogState.importControls}
        currentCourseName={importDialogState.currentCourseName}
        currentControls={importDialogState.currentControls}
      />

      <AlertDialog
        open={errorDialogState.isOpen}
        onOpenChange={(open: boolean) => setErrorDialogState((prev) => ({ ...prev, isOpen: open }))}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" />
              {errorDialogState.title}
            </AlertDialogTitle>
            <AlertDialogDescription className="whitespace-pre-wrap">{errorDialogState.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setErrorDialogState((prev) => ({ ...prev, isOpen: false }))}>
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
