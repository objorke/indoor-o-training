"use client";

import { useState, useEffect, useCallback } from "react";
import { ResultModel, type Course, type Result, type Phase } from "@/lib/models";
import { calculateRunningTime } from "@/lib/time-utils";
import { calculateTrainingTotalTime, findRouteLength } from "@/lib/utils";
import { STORAGE_HISTORY } from "@/lib/constants";

export function useTrainingState({ setPhase }: { setPhase: (phase: Phase) => void }) {
  const [trainingResults, setTrainingResults] = useState<Result | null>(null);
  const [trainingHistory, setTrainingHistory] = useState<Result[]>([]);

  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem(STORAGE_HISTORY);
      if (savedHistory) {
        const migrated = JSON.parse(savedHistory).map(ResultModel.migrate);
        setTrainingHistory(migrated);
        localStorage.setItem(STORAGE_HISTORY, JSON.stringify(migrated));
      }
    } catch (e) {
      console.error("Failed to load training history", e);
    }
  }, []);

  const handleTrainingComplete = useCallback(
    (result: Result) => {
      setTrainingResults(result);
      setTrainingHistory((prev) => {
        const isDuplicate = prev.some((r) => r.date === result.date && r.courseId === result.courseId);
        if (isDuplicate) return prev;
        const next = [result, ...prev].slice(0, 100);
        localStorage.setItem(STORAGE_HISTORY, JSON.stringify(next));
        return next;
      });
      setPhase("all-results");
    },
    [setPhase],
  );

  const handleNewTraining = useCallback(() => {
    setTrainingResults(null);
    setPhase("define");
  }, [setPhase]);

  const handleTrainingAgain = useCallback(() => {
    setPhase("training");
  }, [setPhase]);

  const handleCancelTraining = useCallback(() => {
    setPhase("courses");
  }, [setPhase]);

  const handleViewResults = useCallback(() => {
    setPhase("all-results");
  }, [setPhase]);

  const handleViewTrainingDetails = useCallback(
    (training: Result) => {
      setTrainingResults(training);
      setPhase("results");
    },
    [setPhase],
  );

  const handleImportTrainings = useCallback((trainings: Result[]) => {
    setTrainingHistory((prev) => {
      const migrated = trainings.map(ResultModel.migrate);
      const next = [...migrated, ...prev].slice(0, 100);
      localStorage.setItem(STORAGE_HISTORY, JSON.stringify(next));
      return next;
    });
  }, []);

  const handleDeleteTraining = useCallback(() => {
    setTrainingResults((current) => {
      if (!current?.date) return current;
      const date = current.date;
      setTrainingHistory((prev) => {
        const next = prev.filter((t) => t.date !== date);
        localStorage.setItem(STORAGE_HISTORY, JSON.stringify(next));
        return next;
      });
      setPhase("all-results");
      return null;
    });
  }, [setPhase]);

  const handleBackToAllResults = useCallback(() => {
    setPhase("all-results");
  }, [setPhase]);

  const getBestTimesForCourse = useCallback(
    (courseConfig: Course) => {
      const courseTrainings = trainingHistory.filter((t) => t.courseId === courseConfig.id);
      if (courseTrainings.length <= 1) return null;

      const previous = courseTrainings.slice(1);

      const bestLegTimes: number[] = [];
      const bestThinkingTimes: number[] = [];
      const bestRunningTimes: number[] = [];
      const numLegs = courseConfig.controls + 1;

      for (let i = 0; i < numLegs; i++) {
        let bestTotal = Infinity;
        let bestThinking = Infinity;
        let bestRunning = Infinity;

        for (const t of previous) {
          if (t.legs[i]) {
            const thinking = t.legs[i].thinkingTime || 0;
            const running = calculateRunningTime(findRouteLength(i, t.legs[i].route, courseConfig.validRoutes));
            const total = thinking + running;
            if (total < bestTotal) bestTotal = total;
            if (thinking < bestThinking) bestThinking = thinking;
            if (running < bestRunning) bestRunning = running;
          }
        }

        bestLegTimes.push(bestTotal === Infinity ? 0 : bestTotal);
        bestThinkingTimes.push(bestThinking === Infinity ? 0 : bestThinking);
        bestRunningTimes.push(bestRunning === Infinity ? 0 : bestRunning);
      }

      const bestTotalTime = Math.min(
        ...previous.map((r) => calculateTrainingTotalTime(r.legs, courseConfig.validRoutes)),
      );

      const bestTotalThinkingTime = previous.reduce((min, t) => {
        const total = t.legs.reduce((s, leg) => s + (leg.thinkingTime || 0), 0);
        return Math.min(min, total);
      }, Infinity);

      const bestTotalRunningTime = previous.reduce((min, t) => {
        const total = t.legs.reduce((s, leg, idx) => {
          return s + calculateRunningTime(findRouteLength(idx, leg.route, courseConfig.validRoutes));
        }, 0);
        return Math.min(min, total);
      }, Infinity);

      return {
        bestLegTimes,
        bestThinkingTimes,
        bestRunningTimes,
        bestTotalTime,
        bestTotalThinkingTime: bestTotalThinkingTime === Infinity ? 0 : bestTotalThinkingTime,
        bestTotalRunningTime: bestTotalRunningTime === Infinity ? 0 : bestTotalRunningTime,
      };
    },
    [trainingHistory],
  );

  const handleUpdateRunnerName = useCallback((name: string) => {
    setTrainingResults((current) => {
      if (!current?.date) return current;
      const date = current.date;
      setTrainingHistory((prev) => {
        const next = prev.map((t) => (t.date === date ? { ...t, runnerName: name } : t));
        localStorage.setItem(STORAGE_HISTORY, JSON.stringify(next));
        return next;
      });
      return { ...current, runnerName: name };
    });
  }, []);

  return {
    trainingResults,
    setTrainingResults,
    trainingHistory,
    setTrainingHistory,
    handleTrainingComplete,
    handleNewTraining,
    handleTrainingAgain,
    handleCancelTraining,
    handleViewResults,
    handleViewTrainingDetails,
    handleImportTrainings,
    handleDeleteTraining,
    handleBackToAllResults,
    getBestTimesForCourse,
    handleUpdateRunnerName,
  };
}
