"use client";

import { Scanner } from "@yudiel/react-qr-scanner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface QRScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => void;
}

export function QRScanner({ isOpen, onClose, onScan }: QRScannerProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Scan QR Code</DialogTitle>
          <DialogDescription>
            Point your camera at a course or result QR code.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-[400px] overflow-hidden rounded-lg">
            {isOpen && (
              <Scanner
                onScan={(result) => {
                  if (result?.[0]?.rawValue) {
                    onScan(result[0].rawValue);
                  }
                }}
                styles={{
                  container: { width: "100%" },
                  video: { width: "100%" },
                }}
                scanDelay={300}
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
