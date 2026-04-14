"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Copy, FileDown, UploadCloud } from "lucide-react";

interface ConfirmImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  importCourseName: string;
  importControls: number;
  currentCourseName: string;
  currentControls: number;
}

export function ConfirmImportDialog({
  isOpen,
  onClose,
  onConfirm,
  importCourseName,
  importControls,
  currentCourseName,
  currentControls,
}: ConfirmImportDialogProps) {
  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-[500px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-amber-600">
            <UploadCloud className="h-5 w-5" />
            Course Mismatch Detected
          </AlertDialogTitle>
          <AlertDialogDescription asChild className="space-y-4 pt-2">
            <div>
              <div>
                The results you are trying to import seem to be from a different course, but the number of controls
                matches.
              </div>

              <div className="bg-muted p-3 rounded-md text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Imported Course:</span>
                  <span className="font-medium text-foreground text-right">{importCourseName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Current Course:</span>
                  <span className="font-medium text-foreground text-right">{currentCourseName}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2 mt-2">
                  <span className="text-muted-foreground">Controls:</span>
                  <span className="font-medium text-foreground">{importControls}</span>
                </div>
              </div>

              <div>
                Do you want to proceed with the import? The results will be associated with the current course.
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-amber-600 hover:bg-amber-700">
            Continue Import
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
