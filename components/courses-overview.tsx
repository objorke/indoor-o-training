"use client"

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Download, Github, Star, ScanLine, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import type { Course, Result, TrainingEvent } from "@/lib/models";
import { QRScanner } from "./qr-scanner";
import { ImportDialog } from "./import-dialog";
import { SelectCoursesDialog } from "./select-courses-dialog";
import { trainingEventToCourses, findRouteLength } from "@/lib/utils";
import { BACKUP_FILENAME_PREFIX } from "@/lib/constants";

interface CoursesOverviewProps {
  courses: Course[];
  coursesLoaded: boolean;
  trainingHistory: Result[];
  onSelectCourse: (course: Course) => void;
  onCreateCourse: () => void;
  onImportCourse: (course: Course) => void;
  onViewAbout: () => void;
  onImportFromQR: (scannedText: string) => void;
}

export function CoursesOverview({
  courses,
  coursesLoaded,
  trainingHistory,
  onSelectCourse,
  onCreateCourse,
  onImportCourse,
  onViewAbout,
  onImportFromQR,
}: CoursesOverviewProps) {
  const [isOffline, setIsOffline] = useState(false);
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

  const processImportData = (data: any) => {
    try {
      // Handle TrainingEvent format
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
      } 
      // Migrate old format if needed
      else if (data.config) {
        if (data.config.stairwells && !data.config.stairs) {
          data.config.stairs = data.config.stairwells;
          delete data.config.stairwells;
        }
        onImportCourse(data.config);
        setShowImportDialog(false);
      } else if (data.id && data.controls && (data.stairs || data.stairwells)) {
        // Direct course config - migrate if needed
        if (data.stairwells && !data.stairs) {
          data.stairs = data.stairwells;
          delete data.stairwells;
        }
        onImportCourse(data);
        setShowImportDialog(false);
      } else if (data.results && Array.isArray(data.results)) {
        // Handle results file import attempt in overview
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

  const handleConfirmCourses = (selected: Course[]) => {
    selected.forEach(c => onImportCourse(c));
    setPendingCourses([]);
  }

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
            <Button onClick={() => setShowScanner(true)} variant="outline" title="Scan QR">
              <ScanLine className="w-4 h-4 mr-2" />
              Scan
            </Button>
            <Button onClick={() => setShowImportDialog(true)} variant="outline" title="Import course">
              <Download className="w-4 h-4 mr-2" />
              Import
            </Button>
            <Button onClick={onCreateCourse} variant="outline" size="icon" title="New Course">
              <Plus className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Courses List */}
      {courses.length > 0 ? (
        <div className="bg-card rounded-lg border divide-y divide-border">
          {courses.map((course) => {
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
              <button
                key={course.id}
                type="button"
                onClick={() => onSelectCourse(course)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-primary truncate">{courseName}</p>
                    {hasFoundOptimalRoutes && (
                      <span title="Optimal routes found on all legs" className="shrink-0">
                        <Star className="w-4 h-4 fill-yellow-500 text-yellow-500" />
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
                      <span className="text-xs font-medium bg-green-950 text-green-400 rounded-full px-2 py-0.5">{trainingCount}</span>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
              </button>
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
        <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-4">
            <button onClick={onViewAbout} className="hover:text-foreground transition-colors">
              About the app
            </button>
            <a
              href="https://github.com/objorke/indoor-o-training"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
              title="View on GitHub"
            >
              <Github className="w-5 h-5" />
            </a>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground"
            onClick={() => {
              const backup = { courses, trainingHistory };
              const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `${BACKUP_FILENAME_PREFIX}${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Make backup
          </Button>
        </div>
      </div>
    </div>
  );
}
