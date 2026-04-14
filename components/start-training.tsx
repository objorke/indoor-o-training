"use client"

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft } from "lucide-react";
import type { Course } from "@/lib/models";
import { STORAGE_RUNNER_NAME } from "@/lib/constants";

interface AudioOption {
  id: string;
  label: string;
  file: string;
}

interface StartTrainingProps {
  config: Course;
  onStart: (runnerName: string, audioFile: string) => void;
  onCancel?: () => void;
}

export function StartTraining({ config, onStart, onCancel }: StartTrainingProps) {
  const [runnerName, setRunnerName] = useState("");
  const [selectedAudioFile, setSelectedAudioFile] = useState("none");
  const [audioOptions, setAudioOptions] = useState<AudioOption[]>([]);

  // Load runner name from localStorage
  useEffect(() => {
    try {
      const savedName = localStorage.getItem(STORAGE_RUNNER_NAME);
      if (savedName) setRunnerName(savedName);
    } catch {
      // default to empty string
    }
  }, []);

  // Load audio options from index
  useEffect(() => {
    fetch("/annoying-audio/index.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: AudioOption[]) => setAudioOptions(data))
      .catch(() => {});
  }, []);

  // Save runner name to localStorage
  const handleNameChange = (value: string) => {
    setRunnerName(value);
    localStorage.setItem(STORAGE_RUNNER_NAME, value);
  };

  const handleStart = () => {
    let resolvedAudio = selectedAudioFile;
    if (selectedAudioFile === "random" && audioOptions.length > 0) {
      const picked = audioOptions[Math.floor(Math.random() * audioOptions.length)];
      resolvedAudio = `/annoying-audio/${picked.file}`;
    }
    onStart(runnerName, resolvedAudio);
  };

  // Generate a course name based on config
  const displayCourseName = config.courseName || `${config.controls} Controls - Stairs ${config.stairs.join(", ")}`;

  return (
    <div className="flex-1 flex flex-col p-4 max-w-2xl mx-auto w-full">
      {/* Back Button and Title */}
      <div className="flex items-center justify-between mb-8">
        {onCancel && (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        )}
        <h1 className="text-2xl md:text-3xl font-bold flex-1 text-right">Start Training</h1>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        {/* Event and Course Names */}
        <div className="text-center">
          <h1 className="text-5xl md:text-6xl font-bold text-primary mb-3">{displayCourseName}</h1>
          {config.eventName && <p className="text-xl text-muted-foreground mb-2">{config.eventName}</p>}
        </div>

        {/* Runner Name Input */}
        <div className="w-full max-w-md text-center">
          <Input
            id="runner-name"
            type="text"
            placeholder="Enter your name"
            value={runnerName}
            onChange={(e) => handleNameChange(e.target.value)}
            className="text-base text-center text-foreground font-medium"
          />
        </div>

        {/* Audio Selection */}
        <div className="flex justify-center">
          <select
            id="audio-file"
            value={selectedAudioFile}
            onChange={(e) => setSelectedAudioFile(e.target.value)}
            className="px-3 py-2 text-base rounded-md border border-border bg-secondary"
          >
            <option value="none">No audio</option>
            {audioOptions.length > 0 && <option value="random">Random</option>}
            {audioOptions.map((opt) => (
              <option key={opt.id} value={`/annoying-audio/${opt.file}`}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Start Button */}
        <div className="flex flex-col items-center">
          <Button onClick={handleStart} size="lg" className="text-xl h-16 px-12 font-semibold">
            Start
          </Button>
        </div>
      </div>
    </div>
  );
}
