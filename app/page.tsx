"use client"

import { useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { EditCourse } from "@/components/edit-course";
import { Training } from "@/components/training";
import { DetailedResults } from "@/components/detailed-results";
import { Results } from "@/components/results";
import { CoursesOverview } from "@/components/courses-overview";
import { CourseDetails } from "@/components/course-details";
import { QRCode } from "@/components/qr-code";
import { About } from "@/components/about";
import { UpdateCourseDialog } from "@/components/update-course-dialog";
import { ExampleUpdatesDialog } from "@/components/example-updates-dialog";
import { useCourseState } from "@/hooks/use-course-state";
import { useTrainingState } from "@/hooks/use-training-state";
import { useImportHandlers } from "@/hooks/use-import-handlers";
import type { Phase } from "@/lib/models";
export type { Phase };

function HomeContent() {
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<Phase>("courses");

  const training = useTrainingState({ setPhase });

  const course = useCourseState({
    setPhase,
    setTrainingHistory: training.setTrainingHistory,
  });

  const bestTimes = useMemo(
    () => training.getBestTimesForCourse(course.courseConfig),
    [training.getBestTimesForCourse, course.courseConfig],
  );

  const imports = useImportHandlers({
    setCourses: course.setCourses,
    setCourseConfig: course.setCourseConfig,
    setPendingCourse: course.setPendingCourse,
    setTrainingHistory: training.setTrainingHistory,
    setPhase,
    searchParams,
  });

  return (
    <main className="min-h-screen flex flex-col">
      {phase === "courses" && (
        <CoursesOverview
          courses={course.courses}
          coursesLoaded={course.coursesLoaded}
          trainingHistory={training.trainingHistory}
          onSelectCourse={course.handleSelectCourse}
          onCreateCourse={course.handleCreateCourse}
          onImportCourse={imports.handleImportCourse}
          onViewAbout={() => setPhase("about")}
          onImportFromQR={imports.handleImportFromQR}
        />
      )}
      {phase === "course-details" && (
        <CourseDetails
          course={course.courseConfig}
          trainingHistory={training.trainingHistory.filter((r) => r.courseId === course.courseConfig.id)}
          onBack={() => setPhase("courses")}
          onStartTraining={course.handleStartTrainingFromDetails}
          onViewResults={course.handleViewResultsFromDetails}
          onEditCourse={course.handleEditCourseFromDetails}
        />
      )}
      {phase === "define" && (
        <EditCourse
          config={course.courseConfig}
          onConfigChange={course.handleConfigChange}
          onStartTraining={course.handleSaveCourse}
          trainingHistory={training.trainingHistory}
          onImportData={imports.handleImportData}
          onBack={() => setPhase("course-details")}
          onDelete={() => course.handleDeleteCourse(course.courseConfig.id)}
          onSave={(savedConfig) => {
            course.setCourses((prev) => {
              const idx = prev.findIndex((c) => c.id === savedConfig.id);
              return idx >= 0
                ? prev.map((c, i) => (i === idx ? savedConfig : c))
                : [savedConfig, ...prev];
            });
          }}
        />
      )}
      {phase === "training" && (
        <div className="fixed inset-0 flex flex-col overflow-hidden bg-background z-10">
          <Training
            config={course.courseConfig}
            onComplete={training.handleTrainingComplete}
            onCancel={() => setPhase("course-details")}
          />
        </div>
      )}
      {phase === "all-results" && (
        <Results
          courseConfig={course.courseConfig}
          trainingHistory={training.trainingHistory}
          onBack={() => setPhase("course-details")}
          onViewTrainingDetails={training.handleViewTrainingDetails}
          onImportTrainings={training.handleImportTrainings}
        />
      )}
      {phase === "results" && training.trainingResults && (
        <DetailedResults
          results={training.trainingResults}
          bestTimes={bestTimes}
          onNewTraining={training.handleNewTraining}
          onTrainingAgain={training.handleTrainingAgain}
          onBack={training.handleBackToAllResults}
          onDelete={training.handleDeleteTraining}
          courseConfig={course.courseConfig}
          runnerName={training.trainingResults.runnerName}
          trainingDate={training.trainingResults.date}
          onCourseConfigUpdate={course.handleCourseConfigUpdate}
          onUpdateRunnerName={training.handleUpdateRunnerName}
        />
      )}
      {phase === "qr" && <QRCode config={course.courseConfig} onBack={() => setPhase("courses")} />}
      {phase === "about" && <About onBack={() => setPhase("courses")} />}

      <ExampleUpdatesDialog
        open={course.pendingExampleUpdates.length > 0}
        onOpenChange={(open) => { if (!open) course.handleSkipExampleUpdates(); }}
        courses={course.pendingExampleUpdates}
        onUpdate={course.handleUpdateFromExamples}
        onSkip={course.handleSkipExampleUpdates}
      />
      <UpdateCourseDialog
        open={!!course.pendingCourse}
        onOpenChange={(open) => { if (!open) course.handleCancelImport(); }}
        courseName={course.pendingCourse ? (course.pendingCourse.config.courseName || course.pendingCourse.config.id) : ""}
        onUpdate={course.handleUpdateExistingCourse}
        onSkip={course.handleCancelImport}
      />
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <HomeContent />
    </Suspense>
  );
}
