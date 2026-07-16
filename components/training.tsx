"use client"

import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowUp, ArrowDown, X, ChevronRight, Flag, Home, Volume2, VolumeX, Pause, Play } from "lucide-react";
import { StartTraining } from "@/components/start-training";
import { ResultModel, type Course, type LegResult, type Result } from "@/lib/models";
import { routeToString, stringToRoute } from "@/lib/utils";

interface TrainingProps {
  config: Course;
  onComplete: (results: Result, runnerName?: string) => void;
  onCancel?: () => void;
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

function getLegTitle(legIndex: number, totalControls: number): string {
  if (legIndex === 0) return "Start → 1";
  if (legIndex === totalControls) return `${totalControls} → Finish`;
  return `${legIndex} → ${legIndex + 1}`;
}

export function Training({ config, onComplete, onCancel }: TrainingProps) {
  const [isStarted, setIsStarted] = useState(false);
  const [currentLeg, setCurrentLeg] = useState(0);
  const [trainingTime, setTrainingTime] = useState(0);
  const [thinkingTime, setThinkingTime] = useState(0);
  const [currentRoute, setCurrentRoute] = useState<string[]>([]);
  const [legResults, setLegResults] = useState<LegResult[]>([]);
  const [runnerName, setRunnerName] = useState<string>("");
  const [selectedAudioFile, setSelectedAudioFile] = useState<string>("none");
  const [isMuted, setIsMuted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showConfirmLeave, setShowConfirmLeave] = useState(false);
  const [showConfirmInvalidRoute, setShowConfirmInvalidRoute] = useState(false);
  const [showConfirmWrongFloor, setShowConfirmWrongFloor] = useState(false);
  const [expectedFloor, setExpectedFloor] = useState<number | null>(null);

  const trainingStartTime = useRef<number>(0);
  const legStartTime = useRef<number>(0);
  const animationRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pauseStartTime = useRef<number>(0);
  const totalPausedMs = useRef<number>(0);
  const legPausedMs = useRef<number>(0);
  const legInvalidAttempts = useRef<number>(0);

  const totalLegs = config.controls + 1; // N+1 legs
  const isLastLeg = currentLeg === totalLegs - 1;

  // Calculate current floor based on starting floor and route taken
  const getCurrentFloor = useCallback(() => {
    if (!config.floors || config.floors.length === 0) return null;

    // Get starting floor for the current leg
    const startFloor = config.floors[currentLeg] ?? config.floors[0];
    if (typeof startFloor !== "number") return null;
    let floor = startFloor;

    // Apply route movements
    currentRoute.forEach((item) => {
      if (item === "-") {
        // Stay on same floor
      } else if (item.includes("↑")) {
        floor += 1;
      } else if (item.includes("↓")) {
        floor -= 1;
      }
    });

    return floor;
  }, [config.floors, currentLeg, currentRoute]);

  const currentFloor = getCurrentFloor();

  // Check if at correct floor for next control point
  const isAtCorrectFloor = useCallback(() => {
    if (!config.floors || config.floors.length === 0) return true;

    const nextLegIndex = currentLeg + 1;
    if (nextLegIndex >= config.floors.length) return true;

    const nextFloor = config.floors[nextLegIndex];
    if (typeof nextFloor !== "number") return true;

    const current = getCurrentFloor();
    if (typeof current !== "number") return true;

    return current === nextFloor;
  }, [config.floors, currentLeg, getCurrentFloor]);

  // Validate current route against valid routes
  const isRouteValid = useCallback(() => {
    // If no valid routes defined for this leg, any route is valid
    if (!config.validRoutes || !config.validRoutes[currentLeg]) {
      return true;
    }

    // Filter out empty strings from valid routes for this leg
    const validRoutesList = config.validRoutes[currentLeg].filter((r) => r.route.trim().length > 0);

    // If no valid routes after filtering, any route is valid
    if (validRoutesList.length === 0) {
      return true;
    }

    // Convert current route to uppercase/lowercase format for comparison
    const currentRouteStr = currentRoute
      .map((item) => {
        if (item === "-") return "-"; // Stay on same floor
        if (item.includes("↑")) return item.replace("↑", "").toUpperCase();
        if (item.includes("↓")) return item.replace("↓", "").toLowerCase();
        return item;
      })
      .join("");

    // If no stairs selected, valid only if any valid route is "-" or empty
    if (currentRouteStr === "") {
      return validRoutesList.some((route) => route.route === "-" || route.route.trim() === "");
    }

    // Check if current route matches any valid route
    return validRoutesList.some((validRoute) => validRoute.route === currentRouteStr);
  }, [config.validRoutes, currentLeg, currentRoute]);

  const updateTimers = useCallback(() => {
    const now = performance.now();
    setTrainingTime(now - trainingStartTime.current - totalPausedMs.current);
    setThinkingTime(now - legStartTime.current - legPausedMs.current);
    animationRef.current = requestAnimationFrame(updateTimers);
  }, []);

  const startTraining = useCallback(
    (name: string, audioFile: string) => {
      const now = performance.now();
      trainingStartTime.current = now;
      legStartTime.current = now;
      setRunnerName(name);
      setSelectedAudioFile(audioFile);
      setIsStarted(true);
      animationRef.current = requestAnimationFrame(updateTimers);

      // Start audio if not set to none
      if (audioFile !== "none" && typeof window !== "undefined") {
        const audio = new Audio(audioFile);
        audio.loop = true;
        audio.play().catch((err) => console.error("Audio play failed:", err));
        audioRef.current = audio;
      }
    },
    [updateTimers]
  );

  // Handle muting/unmuting
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const togglePause = useCallback(() => {
    if (isPaused) {
      const pauseDuration = performance.now() - pauseStartTime.current;
      totalPausedMs.current += pauseDuration;
      legPausedMs.current += pauseDuration;
      setIsPaused(false);
      animationRef.current = requestAnimationFrame(updateTimers);
      if (audioRef.current) audioRef.current.play().catch(() => {});
    } else {
      pauseStartTime.current = performance.now();
      cancelAnimationFrame(animationRef.current);
      setIsPaused(true);
      if (audioRef.current) audioRef.current.pause();
    }
  }, [isPaused, updateTimers]);

  const addToRoute = useCallback((stairwell: string, direction: "up" | "down") => {
    const symbol = direction === "up" ? "↑" : "↓";
    setCurrentRoute((prev) => [...prev, `${stairwell}${symbol}`]);
  }, []);

  const removeLastFromRoute = useCallback(() => {
    setCurrentRoute((prev) => prev.slice(0, -1));
  }, []);

  // Find the length of the chosen route by matching against validRoutes
  const findRouteLength = useCallback(
    (legIndex: number, route: string[]): number => {
      if (!config.validRoutes || !config.validRoutes[legIndex]) return 0;

      // Convert route array to string format for comparison
      const routeStr = route
        .map((item) => {
          if (item === "-") return "-";
          if (item.includes("↑")) return item.replace("↑", "").toUpperCase();
          if (item.includes("↓")) return item.replace("↓", "").toLowerCase();
          return item;
        })
        .join("");

      // Handle empty route (no stairs used) as "-"
      const searchStr = routeStr === "" ? "-" : routeStr;

      // Find matching route in validRoutes
      const matchingRoute = config.validRoutes[legIndex].find((r) => r.route === searchStr);
      return matchingRoute?.length ?? 0;
    },
    [config.validRoutes]
  );

  const nextLeg = useCallback(() => {
    const now = performance.now();
    const currentLegTime = now - legStartTime.current - legPausedMs.current;
    const legPause = legPausedMs.current;

    // Find the length of the chosen route
    const legLength = findRouteLength(currentLeg, currentRoute);

    const newLegResult: LegResult = {
      route: routeToString(currentRoute),
      thinkingTime: currentLegTime,
      ...(legPause > 0 ? { pauseTime: legPause } : {}),
      ...(legInvalidAttempts.current > 0 ? { invalidAttempts: legInvalidAttempts.current } : {}),
    };

    const updatedResults = [...legResults, newLegResult];

    if (isLastLeg) {
      // Training complete
      cancelAnimationFrame(animationRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      onComplete(ResultModel.createResult(updatedResults, config.id, runnerName || undefined), runnerName || undefined);
    } else {
      // Move to next leg
      setLegResults(updatedResults);
      setCurrentLeg((prev) => prev + 1);
      setCurrentRoute([]);
      legStartTime.current = now;
      legPausedMs.current = 0;
      legInvalidAttempts.current = 0;
    }
  }, [currentLeg, currentRoute, legResults, isLastLeg, config.controls, onComplete, runnerName, findRouteLength]);

  const handleNextLeg = useCallback(() => {
    const routeValid = isRouteValid();

    // Check floor only if floors are configured and route is not a known valid route
    if (!routeValid && config.floors && config.floors.length > 0 && !isAtCorrectFloor()) {
      const nextLegIndex = currentLeg + 1;
      if (nextLegIndex < config.floors.length) {
        const nextFloor = config.floors[nextLegIndex];
        if (typeof nextFloor === "number") {
          setExpectedFloor(nextFloor);
          setShowConfirmWrongFloor(true);
          return;
        }
      }
    }

    // Then check route validity
    if (routeValid) {
      nextLeg();
    } else {
      legInvalidAttempts.current += 1;
      setShowConfirmInvalidRoute(true);
    }
  }, [config.floors, currentLeg, isAtCorrectFloor, isRouteValid, nextLeg]);

  const previousLeg = useCallback(() => {
    if (currentLeg > 0) {
      const previousResults = legResults.slice(0, -1);
      const previousLegData = legResults[legResults.length - 1];

      // Undo the previous leg's pause contribution from the training total,
      // but start the leg's own pause counter fresh (leg timer resets to 0)
      totalPausedMs.current -= previousLegData.pauseTime ?? 0;
      legPausedMs.current = 0;

      setLegResults(previousResults);
      setCurrentLeg((prev) => prev - 1);
      setCurrentRoute(stringToRoute(previousLegData.route));
      legStartTime.current = performance.now();
      legInvalidAttempts.current = previousLegData.invalidAttempts ?? 0;
    }
  }, [currentLeg, legResults]);

  // Handle keyboard input for adding stairs and navigating
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (!isStarted) return;

      // Space = toggle pause
      if (e.key === " ") {
        e.preventDefault();
        togglePause();
        return;
      }

      if (isPaused) return;

      // Enter = next leg, Shift+Enter = previous leg
      if (e.key === "Enter") {
        e.preventDefault();
        if (e.shiftKey) {
          previousLeg();
        } else {
          handleNextLeg();
        }
        return;
      }

      const key = e.key.toUpperCase();

      // Check if key is a stair letter
      if (config.stairs.includes(key)) {
        // Uppercase = up, lowercase = down
        const direction = e.key === key ? "up" : "down";
        addToRoute(key, direction);
        e.preventDefault();
      }

      // Backspace = undo
      if (e.key === "Backspace") {
        removeLastFromRoute();
        e.preventDefault();
      }

      // Minus or hyphen = same floor
      if (e.key === "-") {
        setCurrentRoute((prev) => [...prev, "-"]);
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [isStarted, isPaused, config.stairs, addToRoute, removeLastFromRoute, handleNextLeg, previousLeg, togglePause, currentRoute]);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);
  if (!isStarted) {
    return <StartTraining config={config} onStart={startTraining} onCancel={onCancel} />;
  }

  return (
    <div className="flex-1 flex flex-col p-4 max-w-lg mx-auto w-full min-h-0 overflow-hidden select-none">
      {/* Header with leg title and cancel button */}
      <div className="flex items-center justify-between mb-6 shrink-0">
        {onCancel && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowConfirmLeave(true)}
            className="text-muted-foreground hover:text-foreground"
          >
            <Home className="w-4 h-4 mr-2" />
          </Button>
        )}
        <h1 className="text-3xl md:text-4xl font-bold text-primary flex-1 text-center">
          {getLegTitle(currentLeg, config.controls)}
        </h1>
        <div className="flex items-center gap-2">
          {selectedAudioFile !== "none" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMuted(!isMuted)}
              className="text-muted-foreground hover:text-foreground"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </Button>
          )}
          {currentFloor !== null && (
            <div className="w-16 h-16 rounded-full bg-gray-500 flex items-center justify-center">
              <span className="text-3xl font-bold text-white">{currentFloor}</span>
            </div>
          )}
        </div>
      </div>
      {/* Current route display */}
      <div className="mb-2 flex items-start gap-2 min-h-10 max-h-22 overflow-y-auto no-scrollbar shrink-0">
        <div className="flex flex-wrap gap-1.5 items-center flex-1 min-w-0">
          {currentRoute.length > 0 ? (
            currentRoute.map((item, index) => {
              const isUp = item.includes("↑");
              const isDown = item.includes("↓");
              return (
                <Badge
                  key={index}
                  variant="secondary"
                  className={`text-base font-mono px-2 py-1 ${
                    isUp
                      ? "bg-red-500/90 text-white hover:bg-red-500"
                      : isDown
                      ? "bg-blue-500/90 text-white hover:bg-blue-500"
                      : ""
                  }`}
                >
                  {item}
                </Badge>
              );
            })
          ) : (
            <span className="text-muted-foreground text-sm">No stairs selected</span>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={removeLastFromRoute}
          disabled={currentRoute.length === 0}
          className="h-8 px-3 text-xs font-semibold shrink-0 bg-yellow-400 hover:bg-yellow-500 text-yellow-900 disabled:opacity-30"
        >
          <X className="w-3 h-3 mr-1" />
          Undo
        </Button>
      </div>
      {/* Stairwell buttons */}
      <div className={`flex-1 min-h-0 overflow-y-auto no-scrollbar transition-opacity ${isPaused ? "opacity-30 pointer-events-none" : ""}`}>
        <div className="grid grid-cols-4 gap-3">
          {config.stairs.map((stairwell) => (
            <div key={stairwell} className="relative flex flex-col gap-0">
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                <span className="text-5xl font-bold font-mono text-white">{stairwell}</span>
              </div>
              <Button
                variant="secondary"
                size="lg"
                className="w-full h-12 text-lg font-mono bg-red-500/90 hover:bg-red-500 text-white rounded-b-none relative"
                onClick={() => addToRoute(stairwell, "up")}
              >
                <ArrowUp className="w-5 h-5 absolute top-2 right-2" />
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="w-full h-12 text-lg font-mono bg-blue-500/90 hover:bg-blue-500 text-white rounded-t-none relative"
                onClick={() => addToRoute(stairwell, "down")}
              >
                <ArrowDown className="w-5 h-5 absolute bottom-2 right-2" />
              </Button>
            </div>
          ))}
        </div>
      </div>
      {/* Previous and Next/Finish buttons */}
      <div className="flex mt-4 gap-3 shrink-0">
        {currentLeg > 0 && (
          <Button onClick={previousLeg} variant="outline" size="lg" className="text-lg h-14 font-semibold" disabled={isPaused}>
            Previous
          </Button>
        )}
        <Button
          onClick={togglePause}
          variant="outline"
          size="lg"
          className="h-14 px-4"
          title={isPaused ? "Resume" : "Pause"}
        >
          {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
        </Button>
        <Button onClick={handleNextLeg} size="lg" className="flex-1 text-lg h-14 font-semibold" disabled={isPaused}>
          {isLastLeg ? (
            <>
              <Flag className="w-5 h-5 mr-2" />
              Finish
            </>
          ) : (
            <>
              Next
              <ChevronRight className="w-5 h-5 ml-2" />
            </>
          )}
        </Button>
      </div>{" "}
      {/* Timers at bottom */}
      <div className="mt-4 pt-4 border-t border-border shrink-0">
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Training Time</p>
            <p className="text-xl md:text-2xl font-mono font-bold">{formatTime(trainingTime)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Leg Time</p>
            <p className="text-xl md:text-2xl font-mono font-bold text-accent">{formatTime(thinkingTime)}</p>
          </div>
        </div>
      </div>
      {/* Confirmation dialog for wrong floor */}
      {showConfirmWrongFloor && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-background border border-border rounded-lg shadow-lg p-6 max-w-sm mx-4">
            <h2 className="text-lg font-semibold mb-2">Wrong Floor?</h2>
            <p className="text-sm text-muted-foreground mb-4">
              You are currently on floor {currentFloor}, but the next control point is on floor {expectedFloor}.
            </p>
            <p className="text-xs text-destructive mb-6">
              If you continue, your route may not be valid and you may get disqualified.
            </p>
            <div className="flex gap-3">
              <Button onClick={() => setShowConfirmWrongFloor(false)} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white" autoFocus>
                Let me correct it
              </Button>
              <Button
                onClick={() => {
                  setShowConfirmWrongFloor(false);
                  if (isRouteValid()) {
                    nextLeg();
                  } else {
                    legInvalidAttempts.current += 1;
                    setShowConfirmInvalidRoute(true);
                  }
                }}
                variant="outline"
                className="flex-1"
              >
                Continue
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Confirmation dialog for invalid routes */}
      {showConfirmInvalidRoute && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-background border border-border rounded-lg shadow-lg p-6 max-w-sm mx-4">
            <h2 className="text-lg font-semibold mb-2">Invalid Route?</h2>
            <p className="text-sm text-muted-foreground mb-4">
              This route is not a known valid route for this leg. The app may sometimes be wrong — you may have found a valid route — but there is likely a much shorter route available.
            </p>
            <p className="text-xs text-destructive mb-6">
              If you continue, your route may not be valid and you may get disqualified.
            </p>
            <div className="flex gap-3">
              <Button onClick={() => setShowConfirmInvalidRoute(false)} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white" autoFocus>
                Let me correct it
              </Button>
              <Button
                onClick={() => {
                  setShowConfirmInvalidRoute(false);
                  nextLeg();
                }}
                variant="outline"
                className="flex-1"
              >
                Continue
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Confirmation dialog */}
      {showConfirmLeave && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-background border border-border rounded-lg shadow-lg p-6 max-w-sm mx-4">
            <h2 className="text-lg font-semibold mb-2">Leave Training?</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Your training progress will be lost. Are you sure you want to leave?
            </p>
            <div className="flex gap-3 justify-end">
              <Button onClick={() => setShowConfirmLeave(false)} variant="outline">
                Continue Racing
              </Button>
              <Button onClick={onCancel} variant="destructive">
                Leave
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
