"use client"

import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

interface AboutProps {
  onBack: () => void;
}

export function About({ onBack }: AboutProps) {
  return (
    <div className="flex-1 flex flex-col p-4 md:p-8 max-w-3xl mx-auto w-full">
      {/* Back Button */}
      <div className="mb-8">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
      </div>

      {/* Content */}
      <div className="space-y-6">
        <div className="flex flex-col items-center text-center mb-4">
          <div className="mb-6 w-24 h-24 relative">
            <img src="/icon.png" alt="Indoor Orienteering Training" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold mb-2">About this app</h1>
          <p className="text-muted-foreground">Train your indoor orienteering route finding skills</p>
        </div>

        <section className="space-y-3">
          <p className="text-muted-foreground leading-relaxed">
            This is a proof-of-concept &ldquo;browser-first&rdquo; web application designed for deliberately practicing and improving indoor
            orienteering skills. Keep your training maps, import the course and route definitions. You train against yourself, and track
            your progress over time. It is perfect for training mental focus and route finding in multi-story buildings.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Why do we only care about the stairs?</h2>
          <p className="text-muted-foreground leading-relaxed">
            On of the complex aspects of indoor orienteering is the three-dimensionality of navigating between floors.
            In most buildings, finding the optimal route within a single floor is relatively straightforward. The
            critical decision-making happens when choosing which stairs to use and in what order.
          </p>
          <p className="text-muted-foreground leading-relaxed">
            We recognize that indoor orienteering involves many challenges beyond stairwell selection. However, these are much more difficult
            to implement in a practical app. We've strategically chosen to focus on stairwell selection because it
            offers significant training value and is feasible to simulate effectively.
          </p>
          <p className="text-muted-foreground leading-relaxed">
            By focusing solely on stairwell selection, this app trains a critical skill in indoor orienteering: planning
            efficient vertical routes across multiple floors. The route choice is essentially solved by determining
            which stairs to use, making this the key strategic element worth practicing.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">How to Use</h2>
          <div className="space-y-3 text-muted-foreground leading-relaxed">
            <div>
              <h3 className="font-semibold text-foreground mb-1">Import a Course</h3>
              <p>
                Click "Import" button to import an example course or a course from a JSON or XML file. It is easiest to create these files in &ldquo;indoor orienteering route analysis&rdquo; software, that can find all the valid routes for each leg.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Create a Course</h3>
              <p>
                Click "New Course" button if you want to define your training course directly in the app.
                Note that it is quite a bit of work to define all the valid routes! Specify the number of controls and available stairs. 
                Define the floor number for each control and the valid routes for each leg. This will be used by the app to verify your trainings.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Start a Training</h3>
              <p>
                Select a course and click the play button to begin. For each leg, select your route by tapping stairs
                and directions (red for up, blue for down), and when done press "Next". If you do mistakes, use the "Undo" button to correct. If there is no floor/level change, just press "Next". The current floor/level number is shown in the top right corner of the screen. The timer tracks your splits and total time.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Review Results</h3>
              <p>
                After completing a training, view detailed results including leg times, routes taken, and whether each route
                was verified, unverified, or invalid. Export results to JSON for external analysis.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Share Results</h3>
              <p>
                Use the QR code feature to share training results with others. Scan the QR code on another device to
                import the training result.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Install as an App</h2>
          <p className="text-muted-foreground leading-relaxed">
            This is a Progressive Web App (PWA) that can be installed on your device for a native app experience:
          </p>
          <div className="space-y-3 text-muted-foreground leading-relaxed">
            <div>
              <h3 className="font-semibold text-foreground mb-1">iPhone/iPad (Safari)</h3>
              <ol className="list-decimal list-inside space-y-1 ml-4">
                <li>Open this page in Safari</li>
                <li>Tap the Share button (square with arrow pointing up)</li>
                <li>Scroll down and tap "Add to Home Screen"</li>
                <li>Tap "Add" to confirm</li>
              </ol>
              <p className="mt-2">The app icon will appear on your home screen and launch like a native app.</p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Android (Chrome)</h3>
              <ol className="list-decimal list-inside space-y-1 ml-4">
                <li>Open this page in Chrome</li>
                <li>Tap the three-dot menu in the top right</li>
                <li>Tap "Add to Home screen" or "Install app"</li>
                <li>Tap "Add" or "Install" to confirm</li>
              </ol>
              <p className="mt-2">The app will be added to your home screen and app drawer.</p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Desktop (Chrome, Edge, or Brave)</h3>
              <ol className="list-decimal list-inside space-y-1 ml-4">
                <li>Look for an install icon in the address bar (computer with download arrow)</li>
                <li>Click the install button, or use the three-dot menu → "Install Indoor Orienteering Training"</li>
                <li>The app will open in its own window without browser controls</li>
              </ol>
              <p className="mt-2">Installed apps work offline and launch faster than opening in a browser.</p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Data Storage</h2>
          <p className="text-muted-foreground leading-relaxed">
            All your data is stored locally in your browser using localStorage. This means:
          </p>
          <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-4">
            <li>Your courses and training results never leave your device</li>
            <li>No account registration or login required</li>
            <li>Data persists between sessions on the same browser</li>
            <li>Clearing browser data will remove your courses and results</li>
            <li>Export your data to JSON files for backup or sharing</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Share Courses</h2>
          <div className="space-y-3 text-muted-foreground leading-relaxed">
            <div>
              <h3 className="font-semibold text-foreground mb-1">Share via QR Code</h3>
              <p>
                The quickest way to share a course. Open a course and click the QR code button to display a shareable QR
                code. Other users can scan it with their device to instantly import the course configuration.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Share via JSON Export/Import</h3>
              <p>
                For more control or to share via email/messaging apps, use the export/import functionality. When editing
                a course, click "Export JSON" at the bottom to download a file containing your course configuration and
                all training results. Share this JSON file with others, and they can import it by opening the courses page
                and selecting the import button to choose the file.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-1">Sync Between Devices</h3>
              <p>
                To backup your data or sync between devices: Export your courses and results as JSON from one device.
                Use cloud storage services (Google Drive, Dropbox, iCloud, OneDrive, etc.) to store the JSON file.
                Access the file from another device, download it, and import it using the import function on the courses
                page. This way, all your courses and training history are synchronized across your devices.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Privacy</h2>
          <p className="text-muted-foreground leading-relaxed">This application respects your privacy:</p>
          <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-4">
            <li>No tracking or analytics</li>
            <li>No cookies</li>
            <li>No data collection or transmission to external servers</li>
            <li>No advertisements</li>
            <li>Open source - inspect the code yourself</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Technology</h2>
          <p className="text-muted-foreground leading-relaxed">
            Built with Next.js, React, and TypeScript. Progressive Web App (PWA) enabled for offline use and
            installation on mobile devices.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Source Code</h2>
          <p className="text-muted-foreground leading-relaxed">
            This project is open source. View the code, report issues, or contribute on{" "}
            <a
              href="https://github.com/objorke/indoor-o-training"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              GitHub
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
