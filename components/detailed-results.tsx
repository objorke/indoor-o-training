"use client"

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  RotateCcw,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Share2,
  Copy,
  Brain,
  Clock,
  Footprints,
  TrendingUp,
  AlertTriangle,
  Medal,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { Course, Result, Route } from "@/lib/models";
import type { LegResult } from "@/lib/models";
import { RouteBadges } from "@/components/route-badges";
import { formatTime, formatTimeShort, calculateRunningTime, RUNNING_SPEED } from "@/lib/time-utils";
import { calculateTrainingTotalTime, findRouteLength } from "@/lib/utils";

interface DetailedResultsProps {
  results: Result;
  bestTimes: {
    bestLegTimes: number[];
    bestThinkingTimes: number[];
    bestRunningTimes: number[];
    bestTotalTime: number;
    bestTotalThinkingTime: number;
    bestTotalRunningTime: number;
  } | null;
  onNewTraining: () => void;
  onTrainingAgain: () => void;
  onBack?: () => void;
  onDelete?: () => void;
  courseConfig?: Course;
  runnerName?: string;
  trainingDate?: string;
  onCourseConfigUpdate?: (config: Course) => void;
  onUpdateRunnerName?: (name: string) => void;
}

function formatDiff(
  current: number,
  best: number
): { text: string; isBetter: boolean; isWorse: boolean; isBest: boolean } {
  if (best === 0 || best === undefined) return { text: "", isBetter: false, isWorse: false, isBest: false };
  // Ensure diff is always >= 0 (can't be faster than best from previous races)
  const diff = Math.max(0, current - best);
  if (diff === 0) {
    return { text: "", isBetter: false, isWorse: false, isBest: true };
  } else if (diff > 0) {
    return { text: `+${formatTimeShort(diff)}`, isBetter: false, isWorse: true, isBest: false };
  }
  return { text: "", isBetter: false, isWorse: false, isBest: false };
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

export function DetailedResults({
  results,
  bestTimes,
  onNewTraining,
  onTrainingAgain,
  onBack,
  onDelete,
  courseConfig,
  runnerName,
  trainingDate,
  onCourseConfigUpdate,
  onUpdateRunnerName,
}: DetailedResultsProps) {
  type DialogState = "closed" | "delete-confirm" | "share" | "edit-name" | "edit-valid-routes" | "edit-invalid-routes";
  const [dialog, setDialog] = useState<DialogState>("closed");
  const [verifyingLeg, setVerifyingLeg] = useState<number | null>(null);
  const [newRunnerName, setNewRunnerName] = useState(runnerName || "");
  const [copied, setCopied] = useState(false);

  // Calculate totals
  const totalLength = results.legs.reduce(
    (sum, leg, index) => sum + findRouteLength(index, leg.route, courseConfig?.validRoutes),
    0,
  );
  const totalRunningTime = results.legs.reduce(
    (sum, leg, index) => sum + calculateRunningTime(findRouteLength(index, leg.route, courseConfig?.validRoutes)),
    0,
  );
  const totalThinkingTime = results.legs.reduce((sum, leg) => sum + (leg.thinkingTime || 0), 0);
  const totalPauseTime = results.legs.reduce((sum, leg) => sum + (leg.pauseTime || 0), 0);
  const totalInvalidAttempts = results.legs.reduce((sum, leg) => sum + (leg.invalidAttempts || 0), 0);

  const totalTime = calculateTrainingTotalTime(results.legs, courseConfig?.validRoutes);
  const totalDiff = bestTimes ? formatDiff(totalTime, bestTimes.bestTotalTime) : null;
  const totalThinkingDiff = bestTimes ? formatDiff(totalThinkingTime, bestTimes.bestTotalThinkingTime) : null;
  const totalRunningDiff = bestTimes ? formatDiff(totalRunningTime, bestTimes.bestTotalRunningTime) : null;
  const courseName =
    courseConfig?.courseName ||
    (courseConfig ? `${courseConfig.controls} Controls - Stairs ${courseConfig.stairs.join(", ")}` : "");

  // Find the optimal (shortest) route length for a leg
  const getOptimalRouteLength = (legIndex: number): number | undefined => {
    if (!courseConfig?.validRoutes || !courseConfig.validRoutes[legIndex]) {
      return undefined;
    }

    const validRoutes = courseConfig.validRoutes[legIndex];
    const routesWithLength = validRoutes.filter(
      (r): r is { route: string; length: number } => typeof r.length === "number",
    );

    if (routesWithLength.length === 0) {
      return undefined;
    }

    // Find the shortest route
    return Math.min(...routesWithLength.map((r) => r.length));
  };

  // Get the best route (shortest) for a leg
  const getBestRoute = (legIndex: number): Route | undefined => {
    if (!courseConfig?.validRoutes || !courseConfig.validRoutes[legIndex]) {
      return undefined;
    }

    const validRoutes = courseConfig.validRoutes[legIndex];
    const routesWithLength = validRoutes.filter(
      (r): r is { route: string; length: number } => typeof r.length === "number",
    );

    if (routesWithLength.length === 0) {
      return undefined;
    }

    // Find the route with the shortest length
    return routesWithLength.reduce((best, current) => (current.length < best.length ? current : best));
  };

  // Calculate time lost by not taking optimal route (in milliseconds)
  const calculateTimeLost = (legLength?: number, optimalLength?: number): number => {
    if (!legLength || !optimalLength || legLength <= optimalLength) {
      return 0;
    }
    return ((legLength - optimalLength) / RUNNING_SPEED) * 1000; // Convert to milliseconds
  };

  const totalTimeLost = results.legs.reduce((sum, leg, index) => {
    const legLength = findRouteLength(index, leg.route, courseConfig?.validRoutes);
    const optimalLength = getOptimalRouteLength(index);
    return sum + calculateTimeLost(legLength, optimalLength);
  }, 0);

  const totalDistanceSaved = results.legs.reduce((sum, leg, index) => {
    const legLength = findRouteLength(index, leg.route, courseConfig?.validRoutes);
    const optimalLength = getOptimalRouteLength(index);
    if (!legLength || !optimalLength || legLength <= optimalLength) return sum;
    return sum + (legLength - optimalLength);
  }, 0);

  // Check if route is verified (in validRoutes)
  // Uses same algorithm as training.tsx
  const isRouteVerified = (legIndex: number): boolean => {
    // If no valid routes defined on the course at all, nothing can be verified
    const hasAnyValidRoutes = courseConfig?.validRoutes?.some(
      (routes) => routes && routes.some((r) => r.route.trim().length > 0),
    );
    if (!hasAnyValidRoutes) {
      return false;
    }

    // If no valid routes config defined for this leg at all, any route is valid
    if (!courseConfig?.validRoutes || courseConfig.validRoutes[legIndex] === undefined) {
      return true;
    }

    const validRoutes = courseConfig.validRoutes[legIndex];

    // If validRoutes array exists but is empty, cannot verify
    if (validRoutes.length === 0) {
      return false;
    }

    // Filter out empty strings from valid routes for this leg
    const validRoutesList = validRoutes.filter((r) => r.route.trim().length > 0);

    // If all entries are empty strings, cannot verify
    if (validRoutesList.length === 0) {
      return false;
    }

    const routeStr = results.legs[legIndex].route;

    // If no stairs selected, valid only if any valid route is "-" or empty
    if (routeStr === "" || routeStr === "-") {
      return validRoutesList.some((route) => route.route === "-" || route.route.trim() === "");
    }

    // Check if current route matches any valid route
    return validRoutesList.some((r) => r.route === routeStr);
  };

  // Check if route is invalid (in invalidRoutes)
  const isRouteInvalid = (legIndex: number): boolean => {
    if (!courseConfig?.invalidRoutes || !courseConfig.invalidRoutes[legIndex]) return false;
    let routeStr = results.legs[legIndex].route;

    // If route is empty (no stairs used), check for "-" in invalidRoutes
    if (routeStr === "" || routeStr === "-") {
      return courseConfig.invalidRoutes[legIndex].some((r) => r.route === "-");
    }

    return courseConfig.invalidRoutes[legIndex].some((r) => r.route === routeStr);
  };

  // Check if all legs are verified
  const allLegsVerified = results.legs.every((_, index) => isRouteVerified(index));

  // Handle approve - add to validRoutes
  const handleApprove = (legIndex: number) => {
    if (!courseConfig || !onCourseConfigUpdate) return;
    let routeStr = results.legs[legIndex].route;

    // If route is empty (no stairs used), use "-" as the route code
    if (routeStr === "") {
      routeStr = "-";
    }

    // Initialize validRoutes properly if it doesn't exist
    const validRoutes = courseConfig.validRoutes
      ? [...courseConfig.validRoutes]
      : Array.from({ length: courseConfig.controls + 1 }, () => []);

    if (!validRoutes[legIndex]) validRoutes[legIndex] = [];
    if (!validRoutes[legIndex].some((r) => r.route === routeStr)) {
      validRoutes[legIndex] = [...validRoutes[legIndex], { route: routeStr }];
    }

    // Remove from invalid routes if present
    let invalidRoutes = courseConfig.invalidRoutes ? [...courseConfig.invalidRoutes] : undefined;
    if (invalidRoutes && invalidRoutes[legIndex]) {
      invalidRoutes[legIndex] = invalidRoutes[legIndex].filter((r) => r.route !== routeStr);
    }
    onCourseConfigUpdate({ ...courseConfig, validRoutes, invalidRoutes });
    setVerifyingLeg(null);
  };

  // Handle disapprove - add to invalidRoutes
  const handleDisapprove = (legIndex: number) => {
    if (!courseConfig || !onCourseConfigUpdate) return;
    let routeStr = results.legs[legIndex].route;

    // If route is empty (no stairs used), use "-" as the route code
    if (routeStr === "") {
      routeStr = "-";
    }

    // Initialize invalidRoutes properly if it doesn't exist
    const invalidRoutes = courseConfig.invalidRoutes
      ? [...courseConfig.invalidRoutes]
      : Array.from({ length: courseConfig.controls + 1 }, () => []);

    if (!invalidRoutes[legIndex]) invalidRoutes[legIndex] = [];
    if (!invalidRoutes[legIndex].some((r) => r.route === routeStr)) {
      invalidRoutes[legIndex] = [...invalidRoutes[legIndex], { route: routeStr }];
    }

    // Remove from valid routes if present
    let validRoutes = courseConfig.validRoutes ? [...courseConfig.validRoutes] : undefined;
    if (validRoutes && validRoutes[legIndex]) {
      validRoutes[legIndex] = validRoutes[legIndex].filter((r) => r.route !== routeStr);
    }
    onCourseConfigUpdate({ ...courseConfig, validRoutes, invalidRoutes });
    setVerifyingLeg(null);
  };

  // Generate shareable link for training results
  const generateShareUrl = (): string => {
    if (typeof window === "undefined" || !courseConfig) return "";

    const parts: string[] = [];
    parts.push("dt=result");
    parts.push(`cid=${encodeURIComponent(courseConfig.id)}`);
    parts.push(`d=${encodeURIComponent(trainingDate || new Date().toISOString())}`);
    if (runnerName) parts.push(`n=${encodeURIComponent(runnerName)}`);
    parts.push(`t=${Math.round(totalTime)}`);

    // Legs route
    const legsRoute = results.legs.map((leg) => leg.route).join(",");
    parts.push(`lr=${legsRoute}`);

    // Legs time
    const legsTime = results.legs.map((leg) => Math.round(leg.thinkingTime)).join(",");
    parts.push(`lt=${legsTime}`);

    return `${window.location.origin}${window.location.pathname}?${parts.join("&")}`;
  };

  const shareUrl = generateShareUrl();

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  return (
    <div className="flex-1 p-4 md:p-8 max-w-3xl mx-auto w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        {onBack && (
          <Button onClick={onBack} variant="ghost" size="sm">
            <ChevronLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        )}
        <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
          {dialog === "edit-name" ? (
            <>
              <input
                type="text"
                value={newRunnerName}
                onChange={(e) => setNewRunnerName(e.target.value)}
                className="min-w-0 flex-1 text-lg font-bold text-right border-b-2 border-primary bg-transparent outline-none px-2"
                placeholder="Runner name"
                autoFocus
              />
              <Button
                onClick={() => {
                  if (onUpdateRunnerName) {
                    onUpdateRunnerName(newRunnerName);
                  }
                  setDialog("closed");
                }}
                size="sm"
                variant="ghost"
                className="shrink-0"
              >
                <Check className="w-4 h-4 text-green-600" />
              </Button>
              <Button
                onClick={() => {
                  setNewRunnerName(runnerName || "");
                  setDialog("closed");
                }}
                size="sm"
                variant="ghost"
                className="shrink-0"
              >
                <X className="w-4 h-4 text-red-600" />
              </Button>
            </>
          ) : (
            <>
              <h1 className="text-2xl md:text-3xl font-bold truncate">{runnerName || "Training Details"}</h1>
              {onUpdateRunnerName && (
                <Button onClick={() => setDialog("edit-name")} size="sm" variant="ghost" className="shrink-0">
                  <Pencil className="w-4 h-4" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>
      <div className="text-center mb-8">
        {courseName && <p className="text-lg font-semibold text-primary">{courseName}</p>}
        {courseConfig?.eventName && <p className="text-muted-foreground">{courseConfig.eventName}</p>}
        {trainingDate && <p className="text-sm text-muted-foreground">{formatDate(trainingDate)}</p>}
      </div>
      {/* Results Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[80px]">Leg</TableHead>
                <TableHead>Route</TableHead>
                <TableHead className="text-right w-[100px]">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.legs.map((leg, index) => {
                const verified = isRouteVerified(index);
                const invalid = isRouteInvalid(index);
                const legLength = findRouteLength(index, leg.route, courseConfig?.validRoutes);
                const runningTime = calculateRunningTime(legLength);
                const thinkingTime = leg.thinkingTime;
                const totalLegTime = thinkingTime + runningTime;
                const optimalLength = getOptimalRouteLength(index);
                const timeLost = calculateTimeLost(legLength, optimalLength);
                const bestRoute = getBestRoute(index);
                const didNotFindBestRoute = bestRoute && timeLost > 0;

                const thinkingTimeDiff = bestTimes
                  ? formatDiff(thinkingTime, bestTimes.bestThinkingTimes[index])
                  : null;
                const runningTimeDiff = bestTimes ? formatDiff(runningTime, bestTimes.bestRunningTimes[index]) : null;
                const totalLegTimeDiff = bestTimes ? formatDiff(totalLegTime, bestTimes.bestLegTimes[index]) : null;

                const legTitle =
                  index === 0
                    ? "Start → 1"
                    : index === (courseConfig?.controls || results.legs.length - 1)
                      ? `${index} → Finish`
                      : `${index} → ${index + 1}`;

                const isInvalidUnverified = !verified && invalid && !!onCourseConfigUpdate;

                return (
                  <TableRow key={index} className={isInvalidUnverified ? "bg-red-950/40 hover:bg-red-950/50" : ""}>
                    <TableCell className="font-medium align-top py-4">{legTitle}</TableCell>
                    <TableCell className="align-top py-4">
                      {/* Your route */}
                      {didNotFindBestRoute && (
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Your route</div>
                      )}
                      <div className="flex flex-col gap-1 mb-1 items-start">
                        <RouteBadges route={leg.route} size="xs" />
                      </div>
                      <div className="text-xs text-muted-foreground mb-2">{legLength > 0 ? `${legLength}m` : ""}</div>
                      {/* Invalid attempts */}
                      {leg.invalidAttempts ? (
                        <div className="flex items-center gap-1 text-xs text-amber-500 mb-2">
                          <AlertTriangle className="w-3 h-3" />
                          {leg.invalidAttempts} invalid {leg.invalidAttempts === 1 ? "try" : "tries"}
                        </div>
                      ) : null}
                      {/* Best route */}
                      {didNotFindBestRoute && (
                        <div className="mt-1 pt-2 border-t border-border/40">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Best route</div>
                          <div className="flex flex-col gap-1 mb-1 items-start">
                            <RouteBadges route={bestRoute.route} size="xs" />
                          </div>
                          <div className="text-xs text-muted-foreground mb-1">
                            {bestRoute.length}m (-{legLength - (optimalLength ?? 0)}m)
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatTimeShort(calculateRunningTime(bestRoute.length ?? 0))} (-{formatTimeShort(timeLost)})
                          </div>
                        </div>
                      )}
                      {/* Verify button */}
                      {!verified && onCourseConfigUpdate && (
                        <div className="mt-2">
                          <button
                            onClick={() => setVerifyingLeg(index)}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                              invalid
                                ? "bg-red-600 text-white hover:bg-red-700"
                                : "bg-secondary text-muted-foreground hover:bg-secondary/80 border border-border"
                            }`}
                          >
                            Verify
                          </button>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono align-top py-4">
                      {/* Your time */}
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Brain className="w-3 h-3" /> {formatTimeShort(thinkingTime)}
                        </div>
                        <div className={`flex items-center gap-1 text-xs ${invalid ? "text-red-500 font-bold" : !verified ? "text-orange-500 font-bold" : "text-muted-foreground"}`}>
                          <Footprints className="w-3 h-3" /> {formatTimeShort(runningTime)}
                        </div>
                        <div className="font-bold">{verified ? formatTimeShort(totalLegTime) : "-"}</div>
                      </div>
                      {/* Invalid / not verified badge */}
                      {(invalid || !verified) && (
                        <div className="mt-2">
                          <Badge variant="destructive" className="text-[10px]">Invalid / not verified</Badge>
                        </div>
                      )}
                      {/* Best result badge */}
                      {verified && !invalid && totalLegTimeDiff?.isBest && (
                        <div className="mt-2">
                          <Badge variant="outline" className="text-[10px] text-yellow-500 border-yellow-500/30 px-1.5"><Medal className="w-3 h-3" /></Badge>
                        </div>
                      )}
                      {/* vs. best */}
                      {bestTimes && verified && !invalid && !totalLegTimeDiff?.isBest && (
                        <div className="flex flex-col items-end gap-1 mt-2 pt-2 border-t border-border/40 text-muted-foreground">
                          <div className="text-[10px] font-semibold uppercase tracking-wide mb-1">vs. best result</div>
                          <div className="text-xs h-[16px] flex items-center gap-1"><Brain className="w-3 h-3" />{thinkingTimeDiff?.text || "-"}</div>
                          <div className="text-xs h-[16px] flex items-center gap-1"><Footprints className="w-3 h-3" />{runningTimeDiff?.text || "-"}</div>
                          <div className="h-[20px] flex items-center text-sm">
                            {verified ? totalLegTimeDiff?.text || "-" : "-"}
                          </div>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {/* Total row */}
              <TableRow className="bg-primary/5 hover:bg-primary/5 font-bold">
                <TableCell className="font-bold align-top py-4">Total</TableCell>
                <TableCell className="align-top py-4">
                  <div className="text-xs text-muted-foreground font-normal mt-1">
                    {totalLength > 0 ? `${totalLength}m` : "—"}
                  </div>
                  {totalInvalidAttempts > 0 && (
                    <div className="flex items-center gap-1 text-xs text-amber-500 font-normal mt-1">
                      <AlertTriangle className="w-3 h-3" />
                      {totalInvalidAttempts} invalid {totalInvalidAttempts === 1 ? "try" : "tries"}
                    </div>
                  )}
                  {totalTimeLost > 0 && (
                    <div className="mt-1 pt-2 border-t border-border/40 flex flex-col gap-1">
                      <div className="text-xs text-muted-foreground font-normal">
                        {totalLength - totalDistanceSaved}m (-{totalDistanceSaved}m)
                      </div>
                      <div className="text-xs text-muted-foreground font-normal">
                        {formatTimeShort(totalRunningTime - totalTimeLost)} (-{formatTimeShort(totalTimeLost)})
                      </div>
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono align-top py-4">
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground font-normal">
                      <Brain className="w-3 h-3" /> {formatTimeShort(totalThinkingTime)}
                    </div>
                    <div className={`flex items-center gap-1 text-xs ${!allLegsVerified ? "text-red-500 font-bold" : "text-muted-foreground font-normal"}`}>
                      <Footprints className="w-3 h-3" /> {formatTimeShort(totalRunningTime)}
                    </div>
                    <div className={`font-bold ${!allLegsVerified ? "text-red-500" : ""}`}>
                      {formatTimeShort(totalTime)}
                    </div>
                  </div>
                  {/* Best result badge */}
                  {totalDiff?.isBest && (
                    <div className="mt-2">
                      <Badge variant="outline" className="text-[10px] text-yellow-500 border-yellow-500/30 px-1.5"><Medal className="w-3 h-3" /></Badge>
                    </div>
                  )}
                  {bestTimes && !totalDiff?.isBest && (
                    <div className="flex flex-col items-end gap-1 mt-2 pt-2 border-t border-border/40 text-muted-foreground font-normal">
                      <div className="text-[10px] font-semibold uppercase tracking-wide mb-1">vs. best result</div>
                      <div className="text-xs h-[16px] flex items-center gap-1"><Brain className="w-3 h-3" />{totalThinkingDiff?.text || "-"}</div>
                      <div className="text-xs h-[16px] flex items-center gap-1"><Footprints className="w-3 h-3" />{totalRunningDiff?.text || "-"}</div>
                      <div className="h-[20px] flex items-center">{totalDiff?.text || "-"}</div>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {/* Pause time notice */}
      {totalPauseTime > 0 && (
        <p className="text-xs text-muted-foreground text-center mt-3">
          Training was paused for {formatTime(totalPauseTime)} (not counted in total time)
        </p>
      )}
      {/* Action buttons */}
      <div className="flex justify-center gap-3 mt-6">
        <Button onClick={() => setDialog("share")} variant="outline" size="sm">
          <Share2 className="w-4 h-4 mr-2" />
          Share Result
        </Button>
        {onDelete && (
          <Button onClick={() => setDialog("delete-confirm")} variant="destructive" size="sm">
            <Trash2 className="w-4 h-4 mr-2" />
            Delete Result
          </Button>
        )}
      </div>
      {/* Confirmation dialog */}
      {dialog === "delete-confirm" && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-background border border-border rounded-lg shadow-lg p-6 max-w-sm mx-4">
            <h2 className="text-lg font-semibold mb-2">Delete Result?</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Are you sure you want to delete this result? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <Button onClick={() => setDialog("closed")} variant="outline">
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setDialog("closed");
                  onDelete?.();
                }}
                variant="destructive"
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Verification dialog */}
      {verifyingLeg !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background border border-border rounded-lg shadow-lg p-6 max-w-2xl w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">
                Verify Route for{" "}
                {verifyingLeg === 0
                  ? "Start → 1"
                  : verifyingLeg === (courseConfig?.controls || results.legs.length - 1)
                    ? `${verifyingLeg} → Finish`
                    : `${verifyingLeg} → ${verifyingLeg + 1}`}
              </h2>
              <Button onClick={() => setVerifyingLeg(null)} variant="ghost" size="sm" className="h-8 w-8 p-0">
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Route visualization */}
            <div className="mb-6">
              <h3 className="text-sm font-medium mb-3 text-muted-foreground">Route Taken:</h3>
              <div className="flex flex-wrap gap-2 p-4 bg-muted/50 rounded-lg">
                <RouteBadges route={results.legs[verifyingLeg].route} size="lg" />
              </div>

              {/* Floor change validation - only show if mismatch */}
              {courseConfig?.floors &&
                courseConfig.floors.length > verifyingLeg + 1 &&
                (() => {
                  const expectedChange =
                    typeof courseConfig.floors[verifyingLeg] === "number" &&
                    typeof courseConfig.floors[verifyingLeg + 1] === "number"
                      ? (courseConfig.floors[verifyingLeg + 1] as number) -
                        (courseConfig.floors[verifyingLeg] as number)
                      : null;
                  let routeChange = 0;
                  for (const char of results.legs[verifyingLeg].route) {
                    if (char === "-") continue;
                    if (/[A-Z]/.test(char)) routeChange++;
                    if (/[a-z]/.test(char)) routeChange--;
                  }
                  return expectedChange !== null && expectedChange !== routeChange ? (
                    <div className="mt-4 p-4 bg-amber-500/10 rounded-lg border border-amber-500/20">
                      <h3 className="text-sm font-medium mb-2 text-amber-900 dark:text-amber-100">Floor Check:</h3>
                      <div className="space-y-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Expected floor change: </span>
                          <span className="font-semibold">{expectedChange}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Route floor change: </span>
                          <span className="font-semibold">{routeChange}</span>
                        </div>
                        <div className="pt-2 border-t border-amber-500/30">
                          <p className="text-amber-900 dark:text-amber-100 font-semibold">
                            ⚠️ Route does not match expected floor change!
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : null;
                })()}
            </div>

            {/* Current valid routes - always show */}
            <div className="mb-6">
              <h3 className="text-sm font-medium mb-3 text-muted-foreground">Valid Routes:</h3>
              <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                {dialog === "edit-valid-routes" && verifyingLeg !== null ? (
                  <div className="flex gap-2">
                    <Input
                      type="text"
                      value={
                        courseConfig?.validRoutes?.[verifyingLeg]
                          ?.map((r) => (r.length ? `${r.route} ${r.length}` : r.route))
                          .join(",") || ""
                      }
                      onChange={(e) => {
                        if (!courseConfig || !onCourseConfigUpdate) return;
                        const validRoutes = [
                          ...(courseConfig.validRoutes || Array(courseConfig.controls + 1).fill([])),
                        ];
                        // Parse "route length" format (e.g., "Ab 48" or just "Ab")
                        const routes = e.target.value.split(",").map((r) => {
                          const trimmed = r.trim();
                          const match = trimmed.match(/^([^\s]+)(?:\s+(\d+))?$/);
                          if (match) {
                            const route = match[1];
                            const length = match[2] ? parseInt(match[2], 10) : undefined;
                            return { route, length };
                          }
                          return { route: trimmed };
                        });
                        validRoutes[verifyingLeg] = routes;
                        onCourseConfigUpdate({ ...courseConfig, validRoutes });
                      }}
                      onBlur={() => setDialog("closed")}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "Escape") {
                          setDialog("closed");
                        }
                      }}
                      className="font-mono bg-secondary"
                      placeholder="e.g., Ab 48,- 30,BA 55"
                      autoFocus
                    />
                  </div>
                ) : (
                  <div
                    onClick={() => onCourseConfigUpdate && setDialog("edit-valid-routes")}
                    className={`${
                      onCourseConfigUpdate ? "cursor-pointer hover:bg-green-500/20" : ""
                    } p-2 rounded min-h-[2rem]`}
                  >
                    {courseConfig?.validRoutes?.[verifyingLeg] &&
                    courseConfig.validRoutes[verifyingLeg].filter((r) => r.route.trim().length > 0).length > 0 ? (
                      <div className="flex flex-wrap gap-3">
                        {courseConfig.validRoutes[verifyingLeg]
                          .filter((r) => r.route.trim().length > 0)
                          .map((route, routeIdx) => (
                            <div key={routeIdx} className="flex gap-1 items-center">
                              <RouteBadges route={route.route} size="sm" />
                              {route.length !== undefined && route.length > 0 && (
                                <span className="text-xs text-muted-foreground ml-1">{route.length}m</span>
                              )}
                              {routeIdx <
                                (courseConfig.validRoutes?.[verifyingLeg]?.filter((r) => r.route.trim().length > 0)
                                  .length ?? 0) -
                                  1 && <span className="text-muted-foreground">,</span>}
                            </div>
                          ))}
                      </div>
                    ) : (
                      <span className="text-muted-foreground italic text-sm">
                        Not defined{onCourseConfigUpdate ? " (click to edit)" : ""}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Current invalid routes - only show if defined */}
            {courseConfig?.invalidRoutes?.[verifyingLeg] &&
              courseConfig.invalidRoutes[verifyingLeg].filter((r) => r.route.trim().length > 0).length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium mb-3 text-muted-foreground">Invalid Routes:</h3>
                  <div className="p-4 bg-red-500/10 rounded-lg border border-red-500/20">
                    {dialog === "edit-invalid-routes" && verifyingLeg !== null ? (
                      <div className="flex gap-2">
                        <Input
                          type="text"
                          value={
                            courseConfig?.invalidRoutes?.[verifyingLeg]
                              ?.map((r) => (r.length ? `${r.route} ${r.length}` : r.route))
                              .join(",") || ""
                          }
                          onChange={(e) => {
                            if (!courseConfig || !onCourseConfigUpdate) return;
                            const invalidRoutes = [
                              ...(courseConfig.invalidRoutes || Array(courseConfig.controls + 1).fill([])),
                            ];
                            // Parse "route length" format (e.g., "Ab 48" or just "Ab")
                            const routes = e.target.value.split(",").map((r) => {
                              const trimmed = r.trim();
                              const match = trimmed.match(/^([^\s]+)(?:\s+(\d+))?$/);
                              if (match) {
                                const route = match[1];
                                const length = match[2] ? parseInt(match[2], 10) : undefined;
                                return { route, length };
                              }
                              return { route: trimmed };
                            });
                            invalidRoutes[verifyingLeg] = routes;
                            onCourseConfigUpdate({ ...courseConfig, invalidRoutes });
                          }}
                          onBlur={() => setDialog("closed")}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === "Escape") {
                              setDialog("closed");
                            }
                          }}
                          className="font-mono bg-secondary"
                          placeholder="e.g., Ab 48,- 30,BA 55"
                          autoFocus
                        />
                      </div>
                    ) : (
                      <div
                        onClick={() => onCourseConfigUpdate && setDialog("edit-invalid-routes")}
                        className={`${
                          onCourseConfigUpdate ? "cursor-pointer hover:bg-red-500/20" : ""
                        } p-2 rounded min-h-[2rem]`}
                      >
                        <div className="flex flex-wrap gap-3">
                          {courseConfig.invalidRoutes[verifyingLeg]
                            .filter((r) => r.route.trim().length > 0)
                            .map((route, routeIdx) => (
                              <div key={routeIdx} className="flex gap-1 items-center">
                                <RouteBadges route={route.route} size="sm" />
                                {route.length !== undefined && route.length > 0 && (
                                  <span className="text-xs text-muted-foreground ml-1">{route.length}m</span>
                                )}
                                {routeIdx <
                                  (courseConfig.invalidRoutes?.[verifyingLeg]?.filter((r) => r.route.trim().length > 0)
                                    .length ?? 0) -
                                    1 && <span className="text-muted-foreground">,</span>}
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

            <p className="text-sm text-muted-foreground mb-6">Is this route valid for this leg?</p>

            <div className="flex gap-3 justify-end">
              <Button onClick={() => handleDisapprove(verifyingLeg)} variant="destructive">
                Disapprove
              </Button>
              <Button
                onClick={() => handleApprove(verifyingLeg)}
                variant="default"
                className="bg-green-600 hover:bg-green-700"
              >
                Approve
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Share dialog */}
      {dialog === "share" && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background border border-border rounded-lg shadow-lg p-6 max-w-md w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Share Result</h2>
              <Button onClick={() => setDialog("closed")} variant="ghost" size="sm" className="h-8 w-8 p-0">
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="text-center mb-4">
              <p className="text-sm text-muted-foreground mb-4">
                Scan this QR code or copy the link to import this training result
              </p>
            </div>

            {/* QR Code */}
            {shareUrl.length < 2000 ? (
              <div className="flex justify-center mb-6 p-4 bg-white rounded-lg">
                <QRCodeSVG value={shareUrl} size={256} level="M" includeMargin={true} />
              </div>
            ) : (
              <div className="text-center mb-6 p-4 bg-muted/50 rounded-lg border border-yellow-500/20">
                <p className="text-sm text-yellow-600 dark:text-yellow-500 font-medium mb-1">
                  Result too large for QR Code
                </p>
                <p className="text-xs text-muted-foreground">Total size: {shareUrl.length} bytes</p>
              </div>
            )}

            {/* Copy Link Button */}
            <div className="flex gap-2">
              <Input value={shareUrl} readOnly className="font-mono text-xs" />
              <Button onClick={handleCopyLink} variant="outline" size="sm" className="shrink-0">
                {copied ? (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-2" />
                    Copy
                  </>
                )}
              </Button>
            </div>

            <div className="mt-4 text-xs text-muted-foreground text-center">
              Anyone with this link can import the training result into their app
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
