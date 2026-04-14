"use client"

import { useState, useMemo, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Copy, Check } from "lucide-react";
import { CourseModel, type Course } from "@/lib/models";
import { compressAndEncode } from "@/lib/url-utils";

interface QRCodeProps {
  config: Course;
  onBack: () => void;
}

interface SizeInfo {
  uncompressed: number;
  compressed: number;
}

export function QRCode({ config, onBack }: QRCodeProps) {
  const [copied, setCopied] = useState(false);
  const [compressed, setCompressed] = useState(false);
  const [sizeInfo, setSizeInfo] = useState<SizeInfo | null>(null);

  // Generate course URL with all details
  const generateUrlWithSize = (useCompression: boolean): { url: string; sizeInfo: SizeInfo } => {
    if (typeof window === "undefined") return { url: "", sizeInfo: { uncompressed: 0, compressed: 0 } };

    const queryParts: string[] = [];
    queryParts.push(`id=${config.id}`);
    queryParts.push(`c=${config.controls}`);
    queryParts.push(`s=${config.stairs.join("")}`);

    if (config.eventName) {
      queryParts.push(`e=${encodeURIComponent(config.eventName)}`);
    }
    if (config.courseName) {
      queryParts.push(`n=${encodeURIComponent(config.courseName)}`);
    }
    if (config.eventDate) {
      queryParts.push(`d=${encodeURIComponent(config.eventDate)}`);
    }
    if (config.mapUrl) {
      queryParts.push(`m=${encodeURIComponent(config.mapUrl)}`);
    }

    const floorsParam = CourseModel.serializeFloors(config.floors);
    if (floorsParam) {
      queryParts.push(`f=${floorsParam}`);
    }

    const validRoutesParam = CourseModel.serializeRoutes(config.validRoutes);
    if (validRoutesParam) {
      queryParts.push(`r=${validRoutesParam}`);
    }

    const invalidRoutesParam = CourseModel.serializeRoutes(config.invalidRoutes);
    if (invalidRoutesParam) {
      queryParts.push(`i=${invalidRoutesParam}`);
    }

    const queryString = queryParts.join("&");
    const uncompressedBytes = new TextEncoder().encode(queryString).length;

    if (useCompression) {
      const compressed = compressAndEncode(queryString);
      if (compressed) {
        const compressedBytes = new TextEncoder().encode(`z=${compressed}`).length;
        return {
          url: `${window.location.origin}?z=${compressed}`,
          sizeInfo: {
            uncompressed: uncompressedBytes,
            compressed: compressedBytes,
          },
        };
      }
    }

    return {
      url: `${window.location.origin}?${queryString}`,
      sizeInfo: {
        uncompressed: uncompressedBytes,
        compressed: uncompressedBytes,
      },
    };
  };

  const { url: courseUrl, sizeInfo: newSizeInfo } = useMemo(
    () => generateUrlWithSize(compressed),
    [compressed, config]
  );

  useEffect(() => {
    setSizeInfo(newSizeInfo);
  }, [newSizeInfo]);

  const handleCopyUrl = async () => {
    if (courseUrl) {
      try {
        await navigator.clipboard.writeText(courseUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error("Failed to copy URL:", err);
      }
    }
  };

  // Generate a course name based on config
  const displayCourseName = config.courseName || `${config.controls} Controls - Stairs ${config.stairs.join("")}`;

  return (
    <div className="flex-1 flex flex-col p-4 max-w-2xl mx-auto w-full">
      {/* Back Button */}
      <div className="mb-8">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        {/* Event and Course Names */}
        <div className="text-center">
          {config.eventName && <p className="text-xl text-muted-foreground mb-3">{config.eventName}</p>}
          <h1 className="text-5xl md:text-6xl font-bold text-primary">{displayCourseName}</h1>
        </div>

        {/* QR Code */}
        {courseUrl && (
          <div className="flex flex-col items-center gap-4">
            <div className="bg-white p-4 rounded">
              <QRCodeSVG value={courseUrl} size={200} level="M" />
            </div>
            <div className="text-center max-w-md">
              <p className="text-xs text-muted-foreground break-all font-mono">{courseUrl}</p>
            </div>
            {sizeInfo && (
              <div className="text-xs text-muted-foreground">
                <p>
                  {compressed
                    ? `Compressed: ${sizeInfo.compressed} bytes (from ${sizeInfo.uncompressed} bytes)`
                    : `URL size: ${sizeInfo.uncompressed} bytes`}
                </p>
                {compressed && sizeInfo.uncompressed > 0 && (
                  <p className="text-xs text-green-600">
                    Saved: {sizeInfo.uncompressed - sizeInfo.compressed} bytes (
                    {Math.round((1 - sizeInfo.compressed / sizeInfo.uncompressed) * 100)}%)
                  </p>
                )}
              </div>
            )}
            <Button onClick={handleCopyUrl} variant="outline" size="sm">
              {copied ? (
                <>
                  <Check className="w-4 h-4 mr-2" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 mr-2" />
                  Copy URL
                </>
              )}
            </Button>
            <div className="flex items-center gap-2">
              <Checkbox
                id="compress"
                checked={compressed}
                onCheckedChange={(checked) => setCompressed(checked as boolean)}
              />
              <Label htmlFor="compress" className="text-sm cursor-pointer">
                Compress (experimental)
              </Label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
