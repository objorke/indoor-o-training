"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import type { Course } from "@/lib/models"

function getCourseLength(course: Course): number {
  if (!course.validRoutes) return 0;
  return course.validRoutes.reduce((total, legRoutes) => {
    if (!legRoutes || legRoutes.length === 0) return total;
    const shortest = Math.min(...legRoutes.map(r => r.length ?? 0));
    return total + shortest;
  }, 0);
}

interface SelectCoursesDialogProps {
  courses: Course[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (selectedCourses: Course[]) => void
}

export function SelectCoursesDialog({ courses, open, onOpenChange, onConfirm }: SelectCoursesDialogProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Reset selection when opening
  useEffect(() => {
    if (open) {
      setSelectedIds(new Set())
    }
  }, [open])

  const toggleCourse = (id: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const handleConfirm = () => {
    const selected = courses.filter(c => selectedIds.has(c.id || ""))
    onConfirm(selected)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Select Courses to Import</DialogTitle>
          <DialogDescription>
            The file contains multiple courses. Please select the ones you want to import.
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-2">
            <div className="h-[300px] py-2 overflow-y-auto">
                <div className="space-y-3">
                    {courses.map((course, i) => {
                        const id = course.id || `temp-${i}`
                        return (
                            <div key={id} className="flex items-start gap-2 pl-1">
                                <Checkbox 
                                    id={id} 
                                    checked={selectedIds.has(id)}
                                    onCheckedChange={() => toggleCourse(id)}
                                    className="mt-0.5 shrink-0"
                                />
                                <div className="grid gap-1.5 leading-none">
                                    <Label htmlFor={id} className="font-medium cursor-pointer">
                                        {course.courseName || `Course ${i + 1}`}
                                        {course.classNames && course.classNames.length > 0 && (
                                            <span className="font-normal text-muted-foreground ml-2">
                                                ({course.classNames.join(", ")})
                                            </span>
                                        )}
                                    </Label>
                                    <p className="text-sm text-muted-foreground">
                                        {course.controls} controls, {course.stairs.length} stairs
                                        {course.validRoutes ? `, ${getCourseLength(course)}m` : ""}
                                    </p>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={selectedIds.size === 0}>
            Import ({selectedIds.size})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
