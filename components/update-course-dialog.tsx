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

interface UpdateCourseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseName: string
  onUpdate: () => void
  onSkip: () => void
}

export function UpdateCourseDialog({
  open,
  onOpenChange,
  courseName,
  onUpdate,
  onSkip,
}: UpdateCourseDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Course Already Exists</DialogTitle>
          <DialogDescription>
            The course "{courseName}" already exists, do you want to update the course and route definitions?
          </DialogDescription>
        </DialogHeader>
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
