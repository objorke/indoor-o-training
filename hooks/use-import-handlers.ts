"use client";

import { useEffect, useCallback } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CourseModel, ResultModel, type Course, type Result, type Phase } from "@/lib/models";
import { decompressAndDecode, parseUrlParams } from "@/lib/url-utils";
import { generateGuid } from "@/lib/utils";
import { STORAGE_COURSES, STORAGE_HISTORY } from "@/lib/constants";

type Options = {
  setCourses: React.Dispatch<React.SetStateAction<Course[]>>;
  setCourseConfig: (config: Course) => void;
  setPendingCourse: (pending: { config: Course; existingIndex: number; source: "url" | "import" } | null) => void;
  setTrainingHistory: React.Dispatch<React.SetStateAction<Result[]>>;
  setPhase: (phase: Phase) => void;
  searchParams: ReadonlyURLSearchParams;
};

export function useImportHandlers({
  setCourses,
  setCourseConfig,
  setPendingCourse,
  setTrainingHistory,
  setPhase,
  searchParams,
}: Options) {
  useEffect(() => {
    const compressedParam = searchParams.get("z");
    let queryString = "";

    if (compressedParam) {
      const decompressed = decompressAndDecode(compressedParam);
      if (!decompressed) return;
      queryString = decompressed;
    } else {
      const keys = ["id", "c", "s", "e", "n", "d", "m", "f", "r", "i"];
      const parts: string[] = [];
      for (const key of keys) {
        const value = searchParams.get(key);
        if (value) parts.push(`${key}=${value}`);
      }
      queryString = parts.join("&");
    }

    const params = new URLSearchParams(queryString);
    const idParam = params.get("id");
    const controlsParam = params.get("c");
    const stairsParam = params.get("s");

    if (!idParam || !controlsParam || !stairsParam) return;

    const controls = Number.parseInt(controlsParam, 10);
    const stairs = stairsParam
      .split("")
      .filter((s) => /[A-Z]/i.test(s))
      .map((s) => s.toUpperCase());

    if (controls <= 0 || controls > 99 || stairs.length === 0) return;

    const urlConfig: Course = {
      id: idParam,
      controls,
      stairs,
      eventName: params.get("e") ? decodeURIComponent(params.get("e")!) : "",
      courseName: params.get("n") ? decodeURIComponent(params.get("n")!) : "",
      eventDate: params.get("d") ? decodeURIComponent(params.get("d")!) : "",
      mapUrl: params.get("m") ? decodeURIComponent(params.get("m")!) : "",
    };

    const floorsParam = params.get("f");
    const routesParam = params.get("r");
    const invalidRoutesParam = params.get("i");
    if (floorsParam) urlConfig.floors = CourseModel.parseFloorsParam(floorsParam);
    if (routesParam) urlConfig.validRoutes = CourseModel.parseRoutesParam(routesParam);
    if (invalidRoutesParam) urlConfig.invalidRoutes = CourseModel.parseRoutesParam(invalidRoutesParam);

    const migratedConfig = CourseModel.migrate(urlConfig);

    let parsedCourses: Course[] = [];
    try {
      const savedCourses = localStorage.getItem(STORAGE_COURSES);
      if (savedCourses) {
        parsedCourses = (JSON.parse(savedCourses) as Course[]).map(CourseModel.migrate);
      }
    } catch (e) {
      console.error("Failed to parse courses", e);
    }

    const existingIndex = parsedCourses.findIndex((c) => c.id === idParam);
    if (existingIndex >= 0) {
      setPendingCourse({ config: migratedConfig, existingIndex, source: "url" });
      setCourses(parsedCourses);
    } else {
      const next = [migratedConfig, ...parsedCourses];
      setCourses(next);
      localStorage.setItem(STORAGE_COURSES, JSON.stringify(next));
      setCourseConfig(migratedConfig);
    }
    setPhase("courses");
  }, [searchParams, setCourses, setCourseConfig, setPendingCourse, setPhase]);

  const handleImportData = useCallback(
    (data: { config?: Course; history?: Result[] }) => {
      if (data.config) {
        const migrated = CourseModel.migrate(data.config);
        const imported = { ...migrated, id: migrated.id || generateGuid() };
        setCourseConfig(imported);
      }
      if (data.history && data.history.length > 0) {
        setTrainingHistory((prev) => {
          const merged = [...data.history!.map(ResultModel.migrate), ...prev]
            .filter(
              (t, i, arr) =>
                arr.findIndex((r) => r.date === t.date && r.courseId === t.courseId) === i,
            )
            .slice(0, 100);
          localStorage.setItem(STORAGE_HISTORY, JSON.stringify(merged));
          return merged;
        });
      }
    },
    [setCourseConfig, setTrainingHistory],
  );

  const handleImportCourse = useCallback(
    (importedCourse: Course) => {
      const migrated = CourseModel.migrate(importedCourse);
      const courseWithId = { ...migrated, id: migrated.id || generateGuid() };

      setCourses((prev) => {
        const existingIndex = prev.findIndex((c) => c.id === courseWithId.id);
        if (existingIndex >= 0) {
          setPendingCourse({ config: courseWithId, existingIndex, source: "import" });
          return prev;
        }
        const next = [courseWithId, ...prev];
        localStorage.setItem(STORAGE_COURSES, JSON.stringify(next));
        return next;
      });
    },
    [setCourses, setPendingCourse],
  );

  const handleImportFromQR = useCallback(
    (scannedText: string) => {
      try {
        let params: URLSearchParams;
        try {
          const urlObj = new URL(scannedText);
          params = new URLSearchParams(urlObj.search);
        } catch {
          const qs = scannedText.includes("?") ? scannedText.split("?")[1] : scannedText;
          params = new URLSearchParams(qs);
        }

        const compressedParam = params.get("z");
        if (compressedParam) {
          const decompressed = decompressAndDecode(compressedParam);
          if (!decompressed) {
            toast.error("Failed to decompress QR code data.");
            return;
          }
          params = new URLSearchParams(decompressed);
        }

        const parsed = parseUrlParams(params);
        if (parsed?.race) {
          handleImportData({ history: [parsed.race] });
          toast.success("Training result imported successfully!");
        } else if (parsed?.config) {
          handleImportCourse(parsed.config);
        } else {
          toast.error("Could not recognize course or result in QR code.");
        }
      } catch (e) {
        console.error("QR Scan failed", e);
        toast.error("Error processing QR code.");
      }
    },
    [handleImportData, handleImportCourse],
  );

  return { handleImportData, handleImportCourse, handleImportFromQR };
}
