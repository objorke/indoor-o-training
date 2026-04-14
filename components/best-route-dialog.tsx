"use client"

import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { Route } from "@/lib/models";
import { formatTimeShort } from "@/lib/time-utils";
import { RouteBadges } from "@/components/route-badges";

interface BestRouteDialogProps {
  onClose: () => void;
  bestRoute: Route;
  timeDifference: number; // in milliseconds
}

export function BestRouteDialog({ onClose, bestRoute, timeDifference }: BestRouteDialogProps) {
  const minutes = Math.floor(timeDifference / 60000);
  const seconds = Math.floor((timeDifference % 60000) / 1000);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-background border border-border rounded-lg shadow-lg p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Best Route</h2>
          <Button onClick={onClose} variant="ghost" size="sm" className="h-8 w-8 p-0">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="mb-6">
          <h3 className="text-sm font-medium mb-3 text-muted-foreground">Optimal Route:</h3>
          <div className="flex flex-wrap gap-2 p-4 bg-muted/50 rounded-lg">
            <RouteBadges route={bestRoute.route} size="lg" />
          </div>
          {bestRoute.length !== undefined && bestRoute.length > 0 && (
            <div className="text-sm text-muted-foreground mt-2">{bestRoute.length}m</div>
          )}
        </div>

        <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/20 mb-6">
          <p className="text-sm text-center">
            This route is{" "}
            {minutes > 0 && (
              <>
                <strong>{minutes}</strong> {minutes === 1 ? "minute" : "minutes"}
                {seconds > 0 && " and "}
              </>
            )}
            {seconds > 0 && (
              <>
                <strong>{seconds}</strong> {seconds === 1 ? "second" : "seconds"}
              </>
            )}{" "}
            faster than the route you chose.
          </p>
        </div>

        <div className="flex justify-end">
          <Button onClick={onClose} variant="outline">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
