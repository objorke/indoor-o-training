"use client"

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ArrowDownAZ, ArrowUpDown, BarChart2, CalendarArrowDown, Download, HardDriveDownload, Medal, Menu, Plus, ScanLine, Star } from "lucide-react";
import { toast } from "sonner";
import type { Course, Result, TrainingEvent } from "@/lib/models";
import { CourseModel, ResultModel } from "@/lib/models";
import { QRScanner } from "./qr-scanner";
import { ImportDialog } from "./import-dialog";
import { SelectCoursesDialog } from "./select-courses-dialog";
import { trainingEventToCourses, findRouteLength } from "@/lib/utils";
import { BACKUP_FILENAME_PREFIX, STORAGE_FILTER_STARRED, STORAGE_SORT_MODE } from "@/lib/constants";

type SortMode = "default" | "date" | "name";

interface CoursesOverviewProps {
  courses: Course[];
  coursesLoaded: boolean;
  trainingHistory: Result[];
  onSelectCourse: (course: Course) => void;
  onCreateCourse: () => void;
  onImportCourse: (course: Course) => void;
  onRestoreBackup: (courses: Course[], history: Result[]) => void;
  onViewAbout: () => void;
  onImportFromQR: (scannedText: string) => void;
  onToggleStar: (courseId: string) => void;
  onViewCourseResults: (course: Course) => void;
  onViewStatistics: () => void;
}

export function CoursesOverview({
  courses,
  coursesLoaded,
  trainingHistory,
  onSelectCourse,
  onCreateCourse,
  onImportCourse,
  onRestoreBackup,
  onViewAbout,
  onImportFromQR,
  onToggleStar,
  onViewCourseResults,
  onViewStatistics,
}: CoursesOverviewProps) {
  const [isOffline, setIsOffline] = useState(false);
  const [filterStarred, setFilterStarred] = useState<boolean>(() => {
    try { return localStorage.getItem(STORAGE_FILTER_STARRED) === "true"; } catch { return false; }
  });
  const [sortMode, setSortMode] = useState<SortMode>(() => {
    try {
      const v = localStorage.getItem(STORAGE_SORT_MODE);
      return (v === "date" || v === "name") ? v : "default";
    } catch { return "default"; }
  });
  const [showScanner, setShowScanner] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showSelectCoursesDialog, setShowSelectCoursesDialog] = useState(false);
  const [pendingCourses, setPendingCourses] = useState<Course[]>([]);

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_FILTER_STARRED, String(filterStarred)); } catch { /* ignore */ }
  }, [filterStarred]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_SORT_MODE, sortMode); } catch { /* ignore */ }
  }, [sortMode]);

  const handleBackup = () => {
    const backup = { courses, trainingHistory };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${BACKUP_FILENAME_PREFIX}${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const processImportData = (data: any) => {
    try {
      if (data.courses && Array.isArray(data.courses)) {
        const importedCourses = trainingEventToCourses(data as TrainingEvent);
        if (importedCourses.length > 1) {
          setPendingCourses(importedCourses);
          setShowImportDialog(false);
          setShowSelectCoursesDialog(true);
        } else if (importedCourses.length === 1) {
          onImportCourse(importedCourses[0]);
          setShowImportDialog(false);
        } else {
          toast.error("No courses found in the imported file.");
        }
      } else if (data.config) {
        if (data.config.stairwells && !data.config.stairs) {
          data.config.stairs = data.config.stairwells;
          delete data.config.stairwells;
        }
        onImportCourse(data.config);
        setShowImportDialog(false);
      } else if (data.id && data.controls && (data.stairs || data.stairwells)) {
        if (data.stairwells && !data.stairs) {
          data.stairs = data.stairwells;
          delete data.stairwells;
        }
        onImportCourse(data);
        setShowImportDialog(false);
      } else if (data.results && Array.isArray(data.results)) {
        const courseId = data.course?.id || (data.results.length > 0 ? data.results[0].courseId : null);
        if (courseId) {
          const course = courses.find((c) => c.id === courseId);
          if (course) {
            const courseName = course.courseName || `${course.controls} Controls`;
            toast.info(
              `These are training results for "${courseName}". Please open that course and use the 'Results' view to import them.`
            );
          } else {
            toast.error("The course for these results was not found. Please import the course configuration first.");
          }
        } else {
          toast.error("Invalid file format: Contains results but no course identification.");
        }
      } else {
        toast.error("Invalid course file format.");
      }
    } catch (err) {
      console.error("Failed to import course", err);
      toast.error("Failed to import course. Please check the file format.");
    }
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        processImportData(data);
      } catch (err) {
        console.error("Failed to parse JSON", err);
        toast.error("Failed to parse JSON file.");
      }
    };
    reader.readAsText(file);
  };

  const handleImportUrl = async (url: string) => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      processImportData(data);
    } catch (err) {
      console.error("Failed to load example", err);
      toast.error("Failed to load example.");
    }
  };

  const handleRestoreBackupFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (data && Array.isArray(data.courses) && Array.isArray(data.trainingHistory)) {
          const migratedCourses = (data.courses as unknown[]).map(CourseModel.migrate);
          const migratedHistory = (data.trainingHistory as unknown[]).map(ResultModel.migrate);
          onRestoreBackup(migratedCourses, migratedHistory);
          setShowImportDialog(false);
        } else {
          toast.error("Invalid backup file. Expected a file created by 'Backup'.");
        }
      } catch {
        toast.error("Failed to read backup file.");
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmCourses = (selected: Course[]) => {
    selected.forEach((c) => onImportCourse(c));
    setPendingCourses([]);
  };

  const cycleSortMode = () => {
    setSortMode((prev) => prev === "default" ? "date" : prev === "date" ? "name" : "default");
  };

  const sortTitle = sortMode === "date" ? "Sorted: newest first" : sortMode === "name" ? "Sorted: A–Z" : "Sort";
  const SortIcon = sortMode === "date" ? CalendarArrowDown : sortMode === "name" ? ArrowDownAZ : ArrowUpDown;

  const visibleCourses = courses
    .filter((c) => !filterStarred || c.starred)
    .slice()
    .sort((a, b) => {
      if (sortMode === "date") {
        return (b.eventDate ?? "").localeCompare(a.eventDate ?? "");
      }
      if (sortMode === "name") {
        const na = (a.eventName || a.courseName || "").toLowerCase();
        const nb = (b.eventName || b.courseName || "").toLowerCase();
        return na.localeCompare(nb);
      }
      return 0;
    });

  return (
    <div className="flex-1 flex flex-col p-4 md:p-8 max-w-4xl mx-auto w-full">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-bold flex items-center">
            <img src="/icon.png" alt="" className="w-8 h-8 mr-3" />
            <span className="hidden sm:inline">Indoor Orienteering Training</span>
          </h1>
          <div className="flex gap-2">
            <Button
              onClick={() => setFilterStarred((v) => !v)}
              variant={filterStarred ? "default" : "outline"}
              size="icon"
              title={filterStarred ? "Show all courses" : "Show starred only"}
            >
              <Star className={`w-4 h-4 ${filterStarred ? "fill-yellow-400 text-yellow-400" : ""}`} />
            </Button>
            <Button
              onClick={cycleSortMode}
              variant={sortMode !== "default" ? "default" : "outline"}
              size="icon"
              title={sortTitle}
            >
              <SortIcon className="w-4 h-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" title="Menu">
                  <Menu className="w-5 h-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onCreateCourse}>
                  <Plus className="w-4 h-4" />
                  Create course
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setShowScanner(true)}>
                  <ScanLine className="w-4 h-4" />
                  Scan QR
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowImportDialog(true)}>
                  <Download className="w-4 h-4" />
                  Import
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleBackup}>
                  <HardDriveDownload className="w-4 h-4" />
                  Backup
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onViewStatistics}>
                  <BarChart2 className="w-4 h-4" />
                  Statistics
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Courses List */}
      {courses.length > 0 ? (
        <div className="bg-card rounded-lg border divide-y divide-border">
          {visibleCourses.map((course) => {
            const courseName = course.courseName || `${course.controls} Controls`;
            const hasFoundOptimalRoutes = (() => {
              if (!course.validRoutes || course.validRoutes.length === 0) return false;
              const courseTrainings = trainingHistory.filter((r) => r.courseId === course.id);
              if (courseTrainings.length === 0) return false;
              return courseTrainings.some((training) =>
                training.legs.every((leg, legIndex) => {
                  const legRoutes = course.validRoutes?.[legIndex];
                  if (!legRoutes || legRoutes.length === 0) return true;
                  const lengths = legRoutes.map((r) => r.length ?? 0).filter((l) => l > 0);
                  if (lengths.length === 0) return true;
                  const minLength = Math.min(...lengths);
                  return findRouteLength(legIndex, leg.route, course.validRoutes) === minLength;
                })
              );
            })();
            const trainingCount = trainingHistory.filter((r) => r.courseId === course.id).length;
            return (
              <div
                key={course.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCourse(course)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectCourse(course); }
                  if (e.key === "*") { e.preventDefault(); onToggleStar(course.id); }
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-primary truncate">{courseName}</p>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onToggleStar(course.id); }}
                      title={course.starred ? "Remove star" : "Star this course"}
                      className="shrink-0 text-muted-foreground hover:text-yellow-400 transition-colors"
                    >
                      <Star className={`w-3.5 h-3.5 ${course.starred ? "fill-yellow-400 text-yellow-400" : ""}`} />
                    </button>
                    {hasFoundOptimalRoutes && (
                      <span title="Optimal routes found on all legs" className="shrink-0">
                        <Medal className="w-4 h-4 fill-yellow-500 text-yellow-500" />
                      </span>
                    )}
                  </div>
                  {course.eventName && (
                    <p className="text-sm text-muted-foreground mt-0.5 truncate">{course.eventName}</p>
                  )}
                  <div className="flex items-center gap-3 mt-0.5">
                    {course.eventDate && (
                      <p className="text-xs text-muted-foreground">{course.eventDate}</p>
                    )}
                    {trainingCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onViewCourseResults(course); }}
                        title="View results"
                        className="text-xs font-medium bg-green-950 text-green-400 rounded-full px-2 py-0.5 hover:bg-green-900 transition-colors"
                      >{trainingCount}</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : coursesLoaded ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No courses yet. Create your first course to get started.</p>
          </CardContent>
        </Card>
      ) : null}

      <QRScanner
        isOpen={showScanner}
        onClose={() => setShowScanner(false)}
        onScan={(text) => {
          setShowScanner(false);
          onImportFromQR(text);
        }}
      />

      <ImportDialog
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        onImportFile={handleImportFile}
        onImportUrl={handleImportUrl}
        onRestoreBackup={handleRestoreBackupFile}
      />

      <SelectCoursesDialog
        open={showSelectCoursesDialog}
        onOpenChange={setShowSelectCoursesDialog}
        courses={pendingCourses}
        onConfirm={handleConfirmCourses}
      />

      {/* Offline indicator */}
      {isOffline && (
        <p className="text-center text-xs text-muted-foreground py-2">Offline</p>
      )}

      {/* Footer */}
      <div className="mt-auto pt-8 pb-4">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <button onClick={onViewAbout} className="hover:text-foreground transition-colors">
            About the app
          </button>
          <a
            href="https://github.com/objorke/indoor-o-training"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
            aria-label="View on GitHub"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" /></svg>
          </a>
        </div>
      </div>
    </div>
  );
}
