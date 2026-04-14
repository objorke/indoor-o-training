"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { Course } from "@/lib/models"

interface ExampleUpdatesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  courses: Course[]
  onUpdate: () => void
  onSkip: () => void
}

export function ExampleUpdatesDialog({
  open,
  onOpenChange,
  courses,
  onUpdate,
  onSkip,
}: ExampleUpdatesDialogProps) {
  // Group course names by event
  const grouped = courses.reduce<Record<string, string[]>>((acc, c) => {
    const key = c.eventName || "Unknown event"
    if (!acc[key]) acc[key] = []
    acc[key].push(c.courseName || c.id)
    return acc
  }, {})

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Course Updates Available</DialogTitle>
          <DialogDescription>
            Updated versions of the following courses are available. Do you want to update them?
          </DialogDescription>
        </DialogHeader>
        <div className="py-2 space-y-3">
          {Object.entries(grouped).map(([eventName, courseNames]) => (
            <div key={eventName}>
              <p className="text-sm font-medium">{eventName}</p>
              <p className="text-sm text-muted-foreground">{courseNames.join(", ")}</p>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onSkip}>
            Skip
          </Button>
          <Button onClick={onUpdate}>
            Update
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
