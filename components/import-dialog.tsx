"use client"

import { useState, useEffect, useRef } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Upload, ArchiveRestore, Loader2 } from "lucide-react"

interface Example {
  title: string
  url: string
  date: string
}

interface ImportDialogProps {
  onImportFile: (file: File) => void
  onImportUrl: (url: string) => void
  onRestoreBackup?: (file: File) => void
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function ImportDialog({ onImportFile, onImportUrl, onRestoreBackup, trigger, open, onOpenChange }: ImportDialogProps) {
  const [examples, setExamples] = useState<Example[]>([])
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const backupInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setLoading(true)
      fetch("./examples/index.json")
        .then((res) => res.json())
        .then((data: Example[]) => {
          // Sort by date descending (newest first)
          const sorted = [...data].sort((a, b) => b.date.localeCompare(a.date))
          setExamples(sorted)
          setLoading(false)
        })
        .catch((err) => {
          console.error("Failed to load examples", err)
          setLoading(false)
        })
    }
  }, [open])

  const handleBrowseResult = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      onImportFile(file)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-[425px] max-h-[90vh] h-[85vh] sm:h-auto flex flex-col">
        <DialogHeader>
          <DialogTitle>Import course(s)</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4 flex-1 overflow-hidden">
          <div className="space-y-4 flex flex-col flex-1 overflow-hidden">
            <h3 className="text-sm font-medium">Import from included example</h3>
            {loading ? (
              <div className="flex justify-center p-4">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <div className="flex-1 min-h-[200px] w-full rounded-md border p-4 overflow-y-auto">
                <div className="space-y-2">
                  {examples.map((example, i) => (
                    <Button
                      key={i}
                      variant="ghost"
                      className="w-full justify-start text-left font-normal h-auto py-2"
                      onClick={() => onImportUrl(`./examples/${example.url.replace(/^\.\//, "")}`)}
                    >
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-medium">{example.title}</span>
                        <span className="text-xs text-muted-foreground">{example.date}</span>
                      </div>
                    </Button>
                  ))}
                  {examples.length === 0 && (
                    <div className="text-sm text-muted-foreground text-center py-4">No examples found.</div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or</span>
            </div>
          </div>

          <div className="grid gap-2">
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Open local file...
            </Button>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".json"
              onChange={handleBrowseResult}
            />
            {onRestoreBackup && (
              <>
                <Button
                  variant="outline"
                  onClick={() => backupInputRef.current?.click()}
                >
                  <ArchiveRestore className="mr-2 h-4 w-4" />
                  Restore backup...
                </Button>
                <input
                  type="file"
                  ref={backupInputRef}
                  className="hidden"
                  accept=".json"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) onRestoreBackup(file)
                    e.target.value = ""
                  }}
                />
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
