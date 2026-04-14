import { CourseModel, type Course, type LegResult, type Result } from "@/lib/models";

// LZ compression function
export const lzCompress = (data: Uint8Array): number[] => {
  const output: number[] = [];
  const dict: { [key: string]: number } = {};
  let dictSize = 256;

  // Pre-populate dictionary with single bytes
  for (let i = 0; i < 256; i++) {
    dict[String.fromCharCode(i)] = i;
  }

  let phrase = "";

  for (let i = 0; i < data.length; i++) {
    const char = String.fromCharCode(data[i]);
    const combined = phrase + char;

    if (combined in dict) {
      phrase = combined;
    } else {
      output.push(dict[phrase]);
      if (dictSize < 65536) {
        dict[combined] = dictSize;
        dictSize++;
      }
      phrase = char;
    }
  }

  if (phrase.length > 0) {
    output.push(dict[phrase]);
  }

  return output;
};

export const compressAndEncode = (params: string): string => {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(params);

    const compressed = lzCompress(data);
    const bytes = new Uint8Array(compressed);
    const binaryString = String.fromCharCode(...bytes);

    // Use base64 encoding
    return btoa(binaryString);
  } catch (e) {
    console.error("Compression failed:", e);
    return "";
  }
};

// LZ decompression function
export const lzDecompress = (data: Uint8Array): Uint8Array => {
  const dict: { [key: number]: number[] } = {};
  let dictSize = 256;
  for (let i = 0; i < dictSize; i++) {
    dict[i] = [i];
  }

  let compressed = data;
  let w = [compressed[0]];
  const result: number[] = [...w];
  let i = 1;

  while (i < compressed.length) {
    let k = compressed[i];
    i++;

    if (dict[k]) {
      result.push(...dict[k]);
      const combined = [...w, dict[k][0]];
      if (dictSize < 65536) {
        dict[dictSize] = combined;
        dictSize++;
      }
      w = dict[k];
    } else if (k === dictSize) {
      const combined = [...w, w[0]];
      result.push(...combined);
      if (dictSize < 65536) {
        dict[dictSize] = combined;
        dictSize++;
      }
      w = combined;
    } else {
      throw new Error("Bad compressed k: " + k);
    }
  }

  return new Uint8Array(result);
};

export const decompressAndDecode = (encoded: string): string | null => {
  try {
    const binaryString = atob(encoded);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const decompressed = lzDecompress(bytes);
    const decoder = new TextDecoder();
    return decoder.decode(decompressed);
  } catch (e) {
    console.error("Failed to decompress URL", e);
    return null;
  }
};

export const parseUrlParams = (params: URLSearchParams): { config?: Course; race?: Result } | null => {
  const type = params.get("dt");

  if (type === "result" || type === "race") {
    const courseId = params.get("cid");
    const dateParam = params.get("d");
    if (!courseId || !dateParam) return null;

    const date = decodeURIComponent(dateParam);
    const runnerName = params.get("n") ? decodeURIComponent(params.get("n")!) : undefined;
    // t param (totalTime) is deprecated/redundant for results object but useful for quick display or verification?
    // We just ignore it for the object construction now.
    // const totalTime = Number(params.get("t") || 0);

    const legsRouteStr = params.get("lr") || "";
    const legsTimeStr = params.get("lt") || "";

    const legsRoutes = legsRouteStr.split(",");
    const legsTimes = legsTimeStr.split(",").map(Number);

    const legs: LegResult[] = legsRoutes.map((routeStr, index) => {
      return {
        route: routeStr,
        thinkingTime: legsTimes[index] || 0,
      };
    });

    return {
      race: {
        courseId,
        date,
        runnerName,
        legs,
      },
    };
  }

  const idParam = params.get("id");
  const controlsParam = params.get("c");
  const stairsParam = params.get("s");

  if (idParam && controlsParam && stairsParam) {
    const eventParam = params.get("e");
    const courseParam = params.get("n");
    const dateParam = params.get("d");
    const mapParam = params.get("m");
    const floorsParam = params.get("f");
    const routesParam = params.get("r");
    const invalidRoutesParam = params.get("i");

    const controls = Number.parseInt(controlsParam, 10);
    const stairs = stairsParam
      .split("")
      .filter((s) => /[A-Z]/i.test(s))
      .map((s) => s.toUpperCase());

    if (controls > 0 && controls <= 99 && stairs.length > 0) {
      const urlConfig: Course = {
        id: idParam,
        controls,
        stairs,
        eventName: eventParam ? decodeURIComponent(eventParam) : "",
        courseName: courseParam ? decodeURIComponent(courseParam) : "",
        eventDate: dateParam ? decodeURIComponent(dateParam) : "",
        mapUrl: mapParam ? decodeURIComponent(mapParam) : "",
      };

      if (floorsParam) {
        urlConfig.floors = CourseModel.parseFloorsParam(floorsParam);
      }

      if (routesParam) {
        urlConfig.validRoutes = CourseModel.parseRoutesParam(routesParam);
      }

      if (invalidRoutesParam) {
        urlConfig.invalidRoutes = CourseModel.parseRoutesParam(invalidRoutesParam);
      }

      return { config: urlConfig };
    }
  }

  return null;
};
