"use client";

import { Download, Moon, Sun, X } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import {
	CartesianGrid,
	ComposedChart,
	Customized,
	ResponsiveContainer,
	XAxis,
	YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import type { Course, Result } from "@/lib/models";
import { calculateRunningTime, formatTimeShort } from "@/lib/time-utils";
import { findRouteLength } from "@/lib/utils";

const SERIES_COLORS = [
	"#60a5fa",
	"#34d399",
	"#f472b6",
	"#a78bfa",
	"#fb923c",
	"#fbbf24",
	"#a3e635",
	"#38bdf8",
];

const X_TICK_MS = 30_000; // 30 seconds

type XMetric = "thinking" | "running" | "total" | "thinking_total";
type YMetric = "difficulty" | "length";
type ChartMode = "dark" | "light";

const X_OPTIONS: { value: XMetric; label: string }[] = [
	{ value: "thinking", label: "Thinking time" },
	{ value: "running", label: "Running time" },
	{ value: "total", label: "Thinking + Running time" },
	{ value: "thinking_total", label: "Thinking → Thinking+Running" },
];

const Y_OPTIONS: { value: YMetric; label: string }[] = [
	{ value: "difficulty", label: "Difficulty" },
	{ value: "length", label: "Leg length (m)" },
];

const CHART_THEMES: Record<
	ChartMode,
	{
		bg: string;
		grid: string;
		tick: string;
		regLine: string;
		tooltipBg: string;
		tooltipBorder: string;
		tooltipText: string;
	}
> = {
	dark: {
		bg: "#111111",
		grid: "rgba(255,255,255,0.05)",
		tick: "#6b7280",
		regLine: "rgba(255,255,255,0.55)",
		tooltipBg: "#1c1c1e",
		tooltipBorder: "rgba(255,255,255,0.08)",
		tooltipText: "#e5e7eb",
	},
	light: {
		bg: "#ffffff",
		grid: "rgba(0,0,0,0.07)",
		tick: "#6b7280",
		regLine: "rgba(0,0,0,0.35)",
		tooltipBg: "#f9fafb",
		tooltipBorder: "rgba(0,0,0,0.10)",
		tooltipText: "#111111",
	},
};

function yTickStep(metric: YMetric) {
	return metric === "difficulty" ? 20 : 100;
}

function rangeTicks(from: number, to: number, step: number): number[] {
	const ticks: number[] = [];
	const start = Math.ceil(from / step) * step;
	for (let v = start; v <= to + 1e-9; v += step) ticks.push(Math.round(v));
	return ticks;
}

interface StatisticsProps {
	courses: Course[];
	trainingHistory: Result[];
	initialCourseId: string | null;
	onClose: () => void;
}

interface RawSegment {
	thinkingMs: number;
	runningMs: number;
	lengthM: number;
	difficulty: number | undefined;
	color: string;
	label: string;
	runnerName: string;
	eventName: string;
	courseName: string;
	leg: string;
}

interface DisplaySegment extends RawSegment {
	x1: number;
	x2: number;
	y: number;
}

interface HoverState {
	segment: DisplaySegment;
	x: number;
	y: number;
}

interface RegressionResult {
	slope: number;
	intercept: number;
	r2: number;
	xMin: number;
	xMax: number;
	equation: string;
	outlierCount: number;
}

// ── Outlier / regression helpers ─────────────────────────────────────────────

function iqrBounds(sorted: number[]): [number, number] {
	const n = sorted.length;
	const q1 = sorted[Math.floor(n * 0.25)];
	const q3 = sorted[Math.floor(n * 0.75)];
	const iqr = q3 - q1;
	return [q1 - 1.5 * iqr, q3 + 1.5 * iqr];
}

function filterOutliers(segments: DisplaySegment[]): DisplaySegment[] {
	if (segments.length < 4) return segments;
	const xs = segments.map((s) => s.x2).sort((a, b) => a - b);
	const ys = segments.map((s) => s.y).sort((a, b) => a - b);
	const [xLo, xHi] = iqrBounds(xs);
	const [yLo, yHi] = iqrBounds(ys);
	return segments.filter(
		(s) => s.x2 >= xLo && s.x2 <= xHi && s.y >= yLo && s.y <= yHi,
	);
}

function removeOutliersPoints(
	points: { x: number; y: number }[],
): { x: number; y: number }[] {
	if (points.length < 4) return points;
	const xs = [...points.map((p) => p.x)].sort((a, b) => a - b);
	const ys = [...points.map((p) => p.y)].sort((a, b) => a - b);
	const [xLo, xHi] = iqrBounds(xs);
	const [yLo, yHi] = iqrBounds(ys);
	return points.filter(
		(p) => p.x >= xLo && p.x <= xHi && p.y >= yLo && p.y <= yHi,
	);
}

function sigFig(n: number, digits = 3): string {
	if (!Number.isFinite(n)) return "0";
	return String(parseFloat(n.toPrecision(digits)));
}

function computeRegression(
	segments: DisplaySegment[],
	xLabel: string,
	yLabel: string,
): RegressionResult | null {
	const raw = segments.map((s) => ({ x: s.x2, y: s.y }));
	if (raw.length < 3) return null;

	const clean = removeOutliersPoints(raw);
	if (clean.length < 2) return null;

	const outlierCount = raw.length - clean.length;
	const n = clean.length;
	const sumX = clean.reduce((a, p) => a + p.x, 0);
	const sumY = clean.reduce((a, p) => a + p.y, 0);
	const sumXY = clean.reduce((a, p) => a + p.x * p.y, 0);
	const sumX2 = clean.reduce((a, p) => a + p.x * p.x, 0);
	const denom = n * sumX2 - sumX * sumX;
	if (denom === 0) return null;

	const slope = (n * sumXY - sumX * sumY) / denom;
	const intercept = (sumY - slope * sumX) / n;
	const yMean = sumY / n;
	const ssTot = clean.reduce((a, p) => a + (p.y - yMean) ** 2, 0);
	const ssRes = clean.reduce(
		(a, p) => a + (p.y - (slope * p.x + intercept)) ** 2,
		0,
	);
	const r2 = ssTot < 1e-10 ? 1 : Math.max(0, 1 - ssRes / ssTot);

	const xMin = Math.min(...clean.map((p) => p.x));
	const xMax = Math.max(...clean.map((p) => p.x));

	// Express time as a function of Y (inverted form)
	const slopePerSec = slope * 1000; // Y-units per second
	const invSlope = Math.abs(slopePerSec) < 1e-9 ? null : 1 / slopePerSec; // seconds per Y-unit
	const invIntercept = invSlope === null ? null : -intercept / slopePerSec; // seconds
	const yShort = yLabel.replace(" (m)", "");
	const xShort = xLabel
		.replace(" time", "")
		.replace("Thinking → Thinking+Running", "total");
	const equation =
		invSlope === null
			? `No correlation (R²=${r2.toFixed(2)})`
			: (() => {
					const sign = (invIntercept ?? 0) >= 0 ? "+" : "−";
					return `${xShort}(s) = ${sigFig(invSlope)}·${yShort} ${sign} ${sigFig(Math.abs(invIntercept ?? 0))}   R²=${r2.toFixed(2)}`;
				})();

	return { slope, intercept, r2, xMin, xMax, equation, outlierCount };
}

// ── Chart layer ───────────────────────────────────────────────────────────────

interface CustomizedProps {
	xAxisMap?: Record<string, { scale: (v: number) => number }>;
	yAxisMap?: Record<string, { scale: (v: number) => number }>;
}

interface SegmentLayerProps extends CustomizedProps {
	segments: DisplaySegment[];
	showLine: boolean;
	regression: RegressionResult | null;
	yDomain: [number, number];
	regressionStroke: string;
	onHover: (seg: DisplaySegment | null, x: number, y: number) => void;
}

function SegmentLayer({
	xAxisMap,
	yAxisMap,
	segments,
	showLine,
	regression,
	yDomain,
	regressionStroke,
	onHover,
}: SegmentLayerProps) {
	const xScale = xAxisMap?.[0]?.scale;
	const yScale = yAxisMap?.[0]?.scale;
	if (!xScale || !yScale) return null;

	let regLine: { px1: number; py1: number; px2: number; py2: number } | null =
		null;
	if (regression) {
		const { slope, intercept, xMin, xMax } = regression;
		const clampY = (y: number) => Math.max(yDomain[0], Math.min(yDomain[1], y));
		regLine = {
			px1: xScale(xMin),
			py1: yScale(clampY(slope * xMin + intercept)),
			px2: xScale(xMax),
			py2: yScale(clampY(slope * xMax + intercept)),
		};
	}

	return (
		<g>
			{regLine && (
				<line
					x1={regLine.px1}
					y1={regLine.py1}
					x2={regLine.px2}
					y2={regLine.py2}
					stroke={regressionStroke}
					strokeWidth={1.5}
					strokeDasharray="5 3"
				/>
			)}
			{segments.map((seg, i) => {
				const px1 = xScale(seg.x1);
				const px2 = xScale(seg.x2);
				const py = yScale(seg.y);
				const hitX = showLine ? px1 : px2 - 8;
				const hitW = showLine ? Math.max(px2 - px1, 8) : 16;
				return (
					// biome-ignore lint/suspicious/noArrayIndexKey: SVG segments are positional with stable order
					<g key={i}>
						{/* biome-ignore lint/a11y/noStaticElementInteractions: SVG hit rect for hover tooltip, no keyboard interaction needed */}
						<rect
							x={hitX}
							y={py - 8}
							width={hitW}
							height={16}
							fill="transparent"
							style={{ cursor: "pointer" }}
							onMouseEnter={(e) => onHover(seg, e.clientX, e.clientY)}
							onMouseLeave={() => onHover(null, 0, 0)}
						/>
						{showLine && (
							<>
								<line
									x1={px1}
									x2={px2}
									y1={py}
									y2={py}
									stroke={seg.color}
									strokeWidth={2}
								/>
								<circle cx={px1} cy={py} r={4} fill={seg.color} />
							</>
						)}
						<circle cx={px2} cy={py} r={4} fill={seg.color} />
					</g>
				);
			})}
		</g>
	);
}

// ── Main component ────────────────────────────────────────────────────────────

export function Statistics({
	courses,
	trainingHistory,
	initialCourseId,
	onClose,
}: StatisticsProps) {
	const [selectedCourseId, setSelectedCourseId] = useState<string | "all">(
		initialCourseId ?? "all",
	);
	const [selectedRunner, setSelectedRunner] = useState<string | "all">("all");
	const [xMetric, setXMetric] = useState<XMetric>("thinking_total");
	const [yMetric, setYMetric] = useState<YMetric>("difficulty");
	const [showRegression, setShowRegression] = useState(false);
	const [discardOutliers, setDiscardOutliers] = useState(false);
	const [hoverState, setHoverState] = useState<HoverState | null>(null);
	const [chartMode, setChartMode] = useState<ChartMode>("dark");
	const chartContainerRef = useRef<HTMLDivElement>(null);

	const chartTheme = CHART_THEMES[chartMode];

	const handleHover = useCallback(
		(seg: DisplaySegment | null, x: number, y: number) => {
			setHoverState(seg ? { segment: seg, x, y } : null);
		},
		[],
	);

	const filteredResults = useMemo(() => {
		return trainingHistory.filter((r) => {
			if (selectedCourseId !== "all" && r.courseId !== selectedCourseId)
				return false;
			if (selectedRunner !== "all" && (r.runnerName || "—") !== selectedRunner)
				return false;
			return true;
		});
	}, [trainingHistory, selectedCourseId, selectedRunner]);

	const runnerNames = useMemo(() => {
		const base = trainingHistory.filter(
			(r) => selectedCourseId === "all" || r.courseId === selectedCourseId,
		);
		return Array.from(new Set(base.map((r) => r.runnerName || "—")));
	}, [trainingHistory, selectedCourseId]);

	const handleCourseChange = (id: string | "all") => {
		setSelectedCourseId(id);
		setSelectedRunner("all");
	};

	const rawSegments = useMemo<RawSegment[]>(() => {
		const runnerKeys = Array.from(
			new Set(filteredResults.map((r) => r.runnerName ?? "—")),
		);
		const colorMap: Record<string, string> = {};
		runnerKeys.forEach((name, i) => {
			colorMap[name] = SERIES_COLORS[i % SERIES_COLORS.length];
		});

		const result: RawSegment[] = [];
		for (const run of filteredResults) {
			const course = courses.find((c) => c.id === run.courseId);
			if (!course) continue;
			const name = run.runnerName ?? "—";
			const color = colorMap[name];
			const runnerLabel = `${name} · ${new Date(run.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
			const eventName = course.eventName ?? "";
			const courseName = course.courseName ?? "";
			const totalLegs = run.legs.length;
			for (let i = 0; i < totalLegs; i++) {
				const leg = run.legs[i];
				const legRoutes = course.validRoutes?.[i];
				if (!legRoutes) continue;
				const searchRoute = leg.route === "" ? "-" : leg.route;
				const routeDef = legRoutes.find((r) => r.route === searchRoute);
				if (!routeDef) continue;
				const lengthM = findRouteLength(i, leg.route, course.validRoutes);
				const runningMs = calculateRunningTime(lengthM);
				const thinkingMs = leg.thinkingTime ?? 0;
				const legLabel =
					i === 0
						? "Start → 1"
						: i === totalLegs - 1
							? `${i} → Finish`
							: `${i} → ${i + 1}`;
				result.push({
					thinkingMs,
					runningMs,
					lengthM,
					difficulty: routeDef.difficulty,
					color,
					label: runnerLabel,
					runnerName: name,
					eventName,
					courseName,
					leg: legLabel,
				});
			}
		}
		return result;
	}, [filteredResults, courses]);

	const showLine = xMetric === "thinking_total";

	const allSegments = useMemo<DisplaySegment[]>(() => {
		return rawSegments
			.filter((s) =>
				yMetric === "difficulty" ? s.difficulty !== undefined : s.lengthM > 0,
			)
			.map((s) => {
				const y =
					yMetric === "difficulty" ? (s.difficulty as number) : s.lengthM;
				let x1: number, x2: number;
				if (xMetric === "thinking") {
					x1 = 0;
					x2 = s.thinkingMs;
				} else if (xMetric === "running") {
					x1 = 0;
					x2 = s.runningMs;
				} else if (xMetric === "total") {
					x1 = 0;
					x2 = s.thinkingMs + s.runningMs;
				} else {
					x1 = s.thinkingMs;
					x2 = s.thinkingMs + s.runningMs;
				}
				return { ...s, x1, x2, y };
			});
	}, [rawSegments, xMetric, yMetric]);

	const { segments, hiddenCount } = useMemo(() => {
		if (!discardOutliers) return { segments: allSegments, hiddenCount: 0 };
		const filtered = filterOutliers(allSegments);
		return {
			segments: filtered,
			hiddenCount: allSegments.length - filtered.length,
		};
	}, [allSegments, discardOutliers]);

	const xLabel = X_OPTIONS.find((o) => o.value === xMetric)?.label ?? "";
	const yLabel = Y_OPTIONS.find((o) => o.value === yMetric)?.label ?? "";

	const regression = useMemo(
		() => (showRegression ? computeRegression(segments, xLabel, yLabel) : null),
		[segments, showRegression, xLabel, yLabel],
	);

	const xDomain = useMemo((): [number, number] => {
		if (segments.length === 0) return [0, X_TICK_MS];
		const max = Math.max(...segments.map((s) => s.x2));
		return [0, Math.ceil(max / X_TICK_MS) * X_TICK_MS];
	}, [segments]);

	const yDomain = useMemo((): [number, number] => {
		if (segments.length === 0) return [0, yTickStep(yMetric)];
		const vals = segments.map((s) => s.y);
		const min = Math.min(...vals);
		const max = Math.max(...vals);
		const step = yTickStep(yMetric);
		return [
			Math.floor(Math.max(0, min) / step) * step,
			Math.ceil(max / step) * step,
		];
	}, [segments, yMetric]);

	const xTicks = useMemo(
		() => rangeTicks(xDomain[0], xDomain[1], X_TICK_MS),
		[xDomain],
	);
	const yTicks = useMemo(
		() => rangeTicks(yDomain[0], yDomain[1], yTickStep(yMetric)),
		[yDomain, yMetric],
	);

	const legendEntries = useMemo(() => {
		const seen = new Set<string>();
		return segments
			.filter((s) => {
				if (seen.has(s.runnerName)) return false;
				seen.add(s.runnerName);
				return true;
			})
			.map((s) => ({ label: s.runnerName, color: s.color }));
	}, [segments]);

	const hasData = segments.length > 0;
	const emptyMessage =
		yMetric === "difficulty"
			? "No difficulty data — add difficulty values to route options in the course editor."
			: "No route length data for the selected results.";

	const selectClass = "bg-input border border-border rounded px-2 py-1 text-xs";
	const iconBtnClass =
		"flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors";

	function downloadSvg() {
		const container = chartContainerRef.current;
		if (!container) return;
		const svg = container.querySelector("svg");
		if (!svg) return;

		const { width, height } = svg.getBoundingClientRect();
		const clone = svg.cloneNode(true) as SVGSVGElement;
		clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
		clone.setAttribute("width", String(width));
		clone.setAttribute("height", String(height));
		clone.setAttribute("font-family", "sans-serif");

		const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
		bg.setAttribute("width", "100%");
		bg.setAttribute("height", "100%");
		bg.setAttribute("fill", chartTheme.bg);
		clone.insertBefore(bg, clone.firstChild);

		const serialized = new XMLSerializer().serializeToString(clone);
		const blob = new Blob([serialized], { type: "image/svg+xml" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `statistics-${chartMode}.svg`;
		a.click();
		URL.revokeObjectURL(url);
	}

	return (
		<div className="fixed inset-0 bg-background z-10 flex flex-col overflow-hidden">
			<div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
				<h2 className="text-lg font-semibold">Statistics</h2>
				<Button variant="ghost" size="icon" onClick={onClose}>
					<X className="w-5 h-5" />
				</Button>
			</div>

			<div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 border-b shrink-0 text-xs text-muted-foreground">
				<label className="flex items-center gap-1.5">
					Course
					<select
						className={selectClass}
						value={selectedCourseId}
						onChange={(e) => handleCourseChange(e.target.value)}
					>
						<option value="all">All</option>
						{courses.map((c) => (
							<option key={c.id} value={c.id}>
								{c.courseName || c.eventName || c.id}
							</option>
						))}
					</select>
				</label>
				<label className="flex items-center gap-1.5">
					Runner
					<select
						className={selectClass}
						value={selectedRunner}
						onChange={(e) => setSelectedRunner(e.target.value)}
					>
						<option value="all">All</option>
						{runnerNames.map((name) => (
							<option key={name} value={name}>
								{name}
							</option>
						))}
					</select>
				</label>
				<label className="flex items-center gap-1.5">
					X
					<select
						className={selectClass}
						value={xMetric}
						onChange={(e) => setXMetric(e.target.value as XMetric)}
					>
						{X_OPTIONS.map((o) => (
							<option key={o.value} value={o.value}>
								{o.label}
							</option>
						))}
					</select>
				</label>
				<label className="flex items-center gap-1.5">
					Y
					<select
						className={selectClass}
						value={yMetric}
						onChange={(e) => setYMetric(e.target.value as YMetric)}
					>
						{Y_OPTIONS.map((o) => (
							<option key={o.value} value={o.value}>
								{o.label}
							</option>
						))}
					</select>
				</label>
				<label className="flex items-center gap-1.5 cursor-pointer select-none">
					<input
						type="checkbox"
						checked={discardOutliers}
						onChange={(e) => setDiscardOutliers(e.target.checked)}
						className="w-3 h-3"
					/>
					Remove outliers
				</label>
				<label className="flex items-center gap-1.5 cursor-pointer select-none">
					<input
						type="checkbox"
						checked={showRegression}
						onChange={(e) => setShowRegression(e.target.checked)}
						className="w-3 h-3"
					/>
					Regression
				</label>
				<div className="ml-auto flex items-center gap-2">
					<button
						type="button"
						onClick={downloadSvg}
						title="Download chart as SVG"
						className={iconBtnClass}
					>
						<Download size={15} />
					</button>
					<button
						type="button"
						onClick={() =>
							setChartMode((m) => (m === "dark" ? "light" : "dark"))
						}
						title={
							chartMode === "dark"
								? "Switch to light chart"
								: "Switch to dark chart"
						}
						className={iconBtnClass}
					>
						{chartMode === "dark" ? <Sun size={15} /> : <Moon size={15} />}
					</button>
				</div>
			</div>

			<div className="flex-1 overflow-y-auto px-4 py-4">
				{!hasData ? (
					<div className="flex items-center justify-center h-full text-muted-foreground text-sm text-center px-8">
						{emptyMessage}
					</div>
				) : (
					<div className="flex flex-col gap-3">
						{hiddenCount > 0 && (
							<p className="text-xs text-muted-foreground px-1">
								{hiddenCount} outlier{hiddenCount > 1 ? "s" : ""} hidden
							</p>
						)}
						<div
							ref={chartContainerRef}
							style={{ background: chartTheme.bg, borderRadius: "6px" }}
						>
							<ResponsiveContainer width="100%" height={340}>
								<ComposedChart
									margin={{ top: 16, right: 24, bottom: 24, left: 8 }}
								>
									<CartesianGrid
										stroke={chartTheme.grid}
										strokeDasharray="3 3"
									/>
									<XAxis
										type="number"
										dataKey="x2"
										domain={xDomain}
										ticks={xTicks}
										tickFormatter={(ms: number) => formatTimeShort(ms)}
										tick={{ fill: chartTheme.tick, fontSize: 11 }}
										tickLine={false}
										axisLine={false}
										label={{
											value: xLabel,
											position: "insideBottom",
											offset: -12,
											fill: chartTheme.tick,
											fontSize: 11,
										}}
									/>
									<YAxis
										type="number"
										dataKey="y"
										domain={yDomain}
										ticks={yTicks}
										tickFormatter={(val: number) => String(Math.round(val))}
										tick={{ fill: chartTheme.tick, fontSize: 11 }}
										tickLine={false}
										axisLine={false}
										width={42}
										label={{
											value: yLabel,
											angle: -90,
											position: "insideLeft",
											offset: 12,
											fill: chartTheme.tick,
											fontSize: 11,
										}}
									/>
									<Customized
										component={(props: CustomizedProps) => (
											<SegmentLayer
												{...props}
												segments={segments}
												showLine={showLine}
												regression={regression}
												yDomain={yDomain}
												regressionStroke={chartTheme.regLine}
												onHover={handleHover}
											/>
										)}
									/>
								</ComposedChart>
							</ResponsiveContainer>
						</div>

						{regression && (
							<div className="px-2 py-1.5 rounded bg-muted/40 text-xs font-mono text-muted-foreground">
								{regression.equation}
								{regression.outlierCount > 0 && (
									<span className="ml-3 opacity-60">
										({regression.outlierCount} outlier
										{regression.outlierCount > 1 ? "s" : ""} removed from fit)
									</span>
								)}
							</div>
						)}

						{legendEntries.length > 1 && (
							<div className="flex flex-wrap gap-3 px-1">
								{legendEntries.map((entry) => (
									<div
										key={entry.label}
										className="flex items-center gap-1.5 text-xs text-muted-foreground"
									>
										<span
											style={{
												width: 8,
												height: 8,
												borderRadius: "50%",
												background: entry.color,
												display: "inline-block",
												flexShrink: 0,
											}}
										/>
										{entry.label}
									</div>
								))}
							</div>
						)}
					</div>
				)}
			</div>

			{hoverState && (
				<div
					style={{
						position: "fixed",
						left: hoverState.x + 12,
						top: hoverState.y - 8,
						background: chartTheme.tooltipBg,
						border: `1px solid ${chartTheme.tooltipBorder}`,
						borderRadius: "6px",
						padding: "8px 12px",
						fontSize: "12px",
						color: chartTheme.tooltipText,
						pointerEvents: "none",
						zIndex: 50,
					}}
				>
					<div style={{ color: hoverState.segment.color, marginBottom: 4 }}>
						{hoverState.segment.label}
					</div>
					{hoverState.segment.eventName && (
						<div>{hoverState.segment.eventName}</div>
					)}
					{hoverState.segment.courseName && (
						<div>{hoverState.segment.courseName}</div>
					)}
					<div>{hoverState.segment.leg}</div>
					{hoverState.segment.difficulty !== undefined && (
						<div>Difficulty: {hoverState.segment.difficulty}</div>
					)}
					<div>Length: {hoverState.segment.lengthM} m</div>
					<div>Thinking: {formatTimeShort(hoverState.segment.thinkingMs)}</div>
					<div>Running: {formatTimeShort(hoverState.segment.runningMs)}</div>
				</div>
			)}
		</div>
	);
}
