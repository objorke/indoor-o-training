"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { CourseModel, type Course, type Result, type TrainingEvent, type Phase } from "@/lib/models";
import { trainingEventToCourses, generateGuid } from "@/lib/utils";
import { STORAGE_COURSES, STORAGE_HISTORY, STORAGE_STARRED } from "@/lib/constants";

type Options = {
  setPhase: (phase: Phase) => void;
  setTrainingHistory: React.Dispatch<React.SetStateAction<Result[]>>;
};

export function useCourseState({ setPhase, setTrainingHistory }: Options) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  const [courseConfig, setCourseConfig] = useState<Course>({
    id: generateGuid(),
    controls: 10,
    stairs: [],
    eventName: "",
    courseName: "",
  });
  const [pendingCourse, setPendingCourse] = useState<{
    config: Course;
    existingIndex: number;
    source: "url" | "import";
  } | null>(null);
  const [pendingExampleUpdates, setPendingExampleUpdates] = useState<Course[]>([]);
  const hasCheckedExamples = useRef(false);

  useEffect(() => {
    try {
      const savedCourses = localStorage.getItem(STORAGE_COURSES);
      if (savedCourses) {
        const migrated = JSON.parse(savedCourses).map(CourseModel.migrate);
        setCourses(migrated);
        localStorage.setItem(STORAGE_COURSES, JSON.stringify(migrated));
      }
    } catch (e) {
      console.error("Failed to load courses", e);
    }
    try {
      const savedStarred = localStorage.getItem(STORAGE_STARRED);
      if (savedStarred) setStarredIds(new Set(JSON.parse(savedStarred)));
    } catch {
      // ignore
    }
    setCoursesLoaded(true);
  }, []);

  useEffect(() => {
    if (hasCheckedExamples.current) return;
    hasCheckedExamples.current = true;

    let storedCourses: Course[];
    try {
      const storedRaw = localStorage.getItem(STORAGE_COURSES);
      if (!storedRaw) return;
      storedCourses = (JSON.parse(storedRaw) as Course[]).map(CourseModel.migrate);
    } catch {
      return;
    }
    if (storedCourses.length === 0) return;

    (async () => {
      try {
        const indexRes = await fetch("/examples/index.json");
        if (!indexRes.ok) return;
        const index: Array<{ url: string }> = await indexRes.json();

        const updates: Course[] = [];
        await Promise.all(
          index.map(async (entry) => {
            try {
              const url = entry.url.replace("./", "/examples/");
              const res = await fetch(url);
              if (!res.ok) return;
              const event: TrainingEvent = await res.json();
              if (!event.exportTime || !event.courses) return;

              for (const updated of trainingEventToCourses(event)) {
                const stored = storedCourses.find((c) => c.id === updated.id);
                if (stored) {
                  const newerExport = !stored.updatedAt || new Date(event.exportTime) > new Date(stored.updatedAt);
                  const missingFields =
                    (updated.eventImageUrl && !stored.eventImageUrl) || (updated.country && !stored.country);
                  if (newerExport || missingFields) updates.push(updated);
                }
              }
            } catch {
              // silently ignore per-file failures
            }
          }),
        );

        if (updates.length > 0) setPendingExampleUpdates(updates);
      } catch {
        // silently ignore
      }
    })();
  }, []);

  const handleConfigChange = useCallback((newConfig: Course) => {
    setCourseConfig(newConfig);
  }, []);

  const handleCreateCourse = useCallback(() => {
    const today = new Date().toISOString().split("T")[0];
    setCourseConfig({
      id: generateGuid(),
      controls: 10,
      stairs: [],
      eventName: "",
      courseName: "",
      eventDate: today,
    });
    setPhase("define");
  }, [setPhase]);

  const handleSaveCourse = useCallback(() => {
    const savedConfig = { ...courseConfig, updatedAt: new Date().toISOString() };
    setCourses((prev) => {
      const idx = prev.findIndex((c) => c.id === savedConfig.id);
      const next = idx >= 0 ? prev.map((c, i) => (i === idx ? savedConfig : c)) : [...prev, savedConfig];
      localStorage.setItem(STORAGE_COURSES, JSON.stringify(next));
      return next;
    });
    setPhase("courses");
  }, [courseConfig, setPhase]);

  const handleDeleteCourse = useCallback(
    (courseId: string) => {
      setCourses((prev) => {
        const next = prev.filter((c) => c.id !== courseId);
        localStorage.setItem(STORAGE_COURSES, JSON.stringify(next));
        return next;
      });
      setTrainingHistory((prev) => {
        const next = prev.filter((r) => r.courseId !== courseId);
        localStorage.setItem(STORAGE_HISTORY, JSON.stringify(next));
        return next;
      });
      setPhase("courses");
    },
    [setTrainingHistory, setPhase],
  );

  const handleSelectCourse = useCallback(
    (course: Course) => {
      setCourseConfig(course);
      setPhase("course-details");
    },
    [setPhase],
  );

  const handleStartTrainingFromDetails = useCallback(() => setPhase("training"), [setPhase]);
  const handleViewResultsFromDetails = useCallback(() => setPhase("all-results"), [setPhase]);
  const handleEditCourseFromDetails = useCallback(() => setPhase("define"), [setPhase]);

  const handleEditCourse = useCallback(
    (course: Course) => {
      setCourseConfig(course);
      setPhase("define");
    },
    [setPhase],
  );

  const handleViewCourseResults = useCallback(
    (course: Course) => {
      setCourseConfig(course);
      setPhase("all-results");
    },
    [setPhase],
  );

  const handleViewQR = useCallback(
    (course: Course) => {
      setCourseConfig(course);
      setPhase("qr");
    },
    [setPhase],
  );

  const handleUpdateExistingCourse = useCallback(() => {
    if (!pendingCourse) return;
    setCourses((prev) => {
      const next = [...prev];
      next[pendingCourse.existingIndex] = pendingCourse.config;
      localStorage.setItem(STORAGE_COURSES, JSON.stringify(next));
      return next;
    });
    setPendingCourse(null);
  }, [pendingCourse]);

  const handleAddAsNewCourse = useCallback(() => {
    if (!pendingCourse) return;
    const newCourse = { ...pendingCourse.config, id: generateGuid() };
    setCourses((prev) => {
      const next = [newCourse, ...prev];
      localStorage.setItem(STORAGE_COURSES, JSON.stringify(next));
      return next;
    });
    setPendingCourse(null);
  }, [pendingCourse]);

  const handleCancelImport = useCallback(() => setPendingCourse(null), []);

  const handleUpdateFromExamples = useCallback(() => {
    setCourses((prev) => {
      const next = [...prev];
      for (const course of pendingExampleUpdates) {
        const idx = next.findIndex((c) => c.id === course.id);
        if (idx >= 0) next[idx] = course;
      }
      localStorage.setItem(STORAGE_COURSES, JSON.stringify(next));
      return next;
    });
    setPendingExampleUpdates([]);
  }, [pendingExampleUpdates]);

  const handleSkipExampleUpdates = useCallback(() => setPendingExampleUpdates([]), []);

  const handleToggleStar = useCallback((courseId: string) => {
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (next.has(courseId)) next.delete(courseId);
      else next.add(courseId);
      localStorage.setItem(STORAGE_STARRED, JSON.stringify([...next]));
      return next;
    });
  }, []);

  const handleCourseConfigUpdate = useCallback((updatedConfig: Course) => {
    setCourseConfig(updatedConfig);
    setCourses((prev) => {
      const idx = prev.findIndex((c) => c.id === updatedConfig.id);
      if (idx < 0) return prev;
      const next = [...prev];
      next[idx] = updatedConfig;
      localStorage.setItem(STORAGE_COURSES, JSON.stringify(next));
      return next;
    });
  }, []);

  const coursesWithStarred = courses.map((c) => ({ ...c, starred: starredIds.has(c.id) }));

  return {
    courses: coursesWithStarred,
    coursesLoaded,
    setCourses,
    courseConfig,
    setCourseConfig,
    pendingCourse,
    setPendingCourse,
    pendingExampleUpdates,
    handleConfigChange,
    handleCreateCourse,
    handleSaveCourse,
    handleDeleteCourse,
    handleSelectCourse,
    handleStartTrainingFromDetails,
    handleViewResultsFromDetails,
    handleEditCourseFromDetails,
    handleEditCourse,
    handleViewCourseResults,
    handleViewQR,
    handleUpdateExistingCourse,
    handleAddAsNewCourse,
    handleCancelImport,
    handleUpdateFromExamples,
    handleSkipExampleUpdates,
    handleCourseConfigUpdate,
    handleToggleStar,
  };
}
