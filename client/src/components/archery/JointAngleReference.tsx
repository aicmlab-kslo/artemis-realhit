import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ANGLE_DEFS, angleLabel, type AngleId } from "@shared/angles";
import {
  JOINT_REFERENCE_CONNECTIONS,
  JOINT_REFERENCE_LOCATIONS,
  JOINT_REFERENCE_POINTS,
  jointReferenceGeometry,
} from "@shared/jointReference";

type PictureProps = { angleId: AngleId };

export function JointReferencePicture({ angleId }: PictureProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { def, a, vertex, c, arcPath, wedgePath } = jointReferenceGeometry(angleId);
  return (
    <svg viewBox="0 0 360 480" role="img" aria-labelledby={`${titleId} ${descriptionId}`}
      className="mx-auto block h-auto w-full max-w-[360px] text-muted-foreground">
      <title id={titleId}>{tr("關節位置圖：{angle}", { angle: angleLabel(angleId) })}</title>
      <desc id={descriptionId}>{tr("面向你：圖右為身體左側。金色線段標示所選角度。")}</desc>
      <text x="70" y="25" textAnchor="middle" fontSize="14" fill="currentColor">{tr("身體右側")}</text>
      <text x="290" y="25" textAnchor="middle" fontSize="14" fill="currentColor">{tr("身體左側")}</text>
      <ellipse cx="180" cy="70" rx="27" ry="33" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.45" strokeWidth="3" />
      <path d="M 180 103 L 180 125" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="5" />
      <path d="M 135 125 L 225 125 L 211 256 L 149 256 Z" fill="currentColor" fillOpacity="0.05" />
      <g stroke="currentColor" strokeOpacity="0.4" strokeWidth="6" strokeLinecap="round">
        {JOINT_REFERENCE_CONNECTIONS.map(([from, to]) => {
          const start = JOINT_REFERENCE_POINTS[from];
          const end = JOINT_REFERENCE_POINTS[to];
          return <line key={`${from}-${to}`} x1={start.x} y1={start.y} x2={end.x} y2={end.y} />;
        })}
      </g>
      <g className="text-target-gold" data-angle-highlight={angleId} data-reference-points={def.points.join(",")}>
        <path d={wedgePath} fill="currentColor" fillOpacity="0.2" />
        <path d={`M ${a.x} ${a.y} L ${vertex.x} ${vertex.y} L ${c.x} ${c.y}`}
          fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        <path d={arcPath} fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx={a.x} cy={a.y} r="4" fill="currentColor" />
        <circle cx={c.x} cy={c.y} r="4" fill="currentColor" />
        <circle cx={vertex.x} cy={vertex.y} r="11" fill="none" stroke="currentColor" strokeWidth="2" />
      </g>
      {JOINT_REFERENCE_LOCATIONS.map(location => {
        const active = location.landmark === def.points[1];
        const { point, labelPosition, choices } = location;
        const label = choices.map(choice => choice.number).join(" / ");
        const width = label.length > 2 ? 62 : 30;
        return (
          <g key={location.landmark} className={active ? "text-target-gold" : "text-muted-foreground"}
            data-joint-location={location.landmark}>
            <title>{tr(point.label)}</title>
            <circle cx={point.x} cy={point.y} r="5" fill="currentColor" />
            <line x1={point.x} y1={point.y} x2={labelPosition.x} y2={labelPosition.y}
              stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" />
            <rect x={labelPosition.x - width / 2} y={labelPosition.y - 12} width={width} height="24"
              rx="8" className="fill-background" stroke="currentColor" strokeOpacity="0.6" />
            <text x={labelPosition.x} y={labelPosition.y + 5} textAnchor="middle" fontSize="14"
              fontWeight={active ? "700" : "500"} fill="currentColor">{label}</text>
          </g>
        );
      })}
    </svg>
  );
}

type Props = {
  angleId: AngleId;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAngleChange: (id: AngleId) => void;
};

/** Preview only: selection never changes the user's joint rows or saved ranges. */
export function JointAngleReference({ angleId, open, onOpenChange, onAngleChange }: Props) {
  const contentId = useId();
  const { a, vertex, c } = jointReferenceGeometry(angleId);
  return (
    <section className="overflow-hidden rounded-xl border border-border/60 bg-background/30">
      <button type="button" aria-expanded={open} aria-controls={contentId}
        onClick={() => onOpenChange(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm font-medium">
        {tr("關節位置圖（{count} 種角度）", { count: ANGLE_DEFS.length })}
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div id={contentId} className="space-y-3 border-t border-border/50 p-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {tr("選擇下方角度，查看位置及參考線。肩部及髖部各有兩種角度。")}
          </p>
          <div className="grid gap-4 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
            <figure className="min-w-0">
              <JointReferencePicture angleId={angleId} />
              <figcaption aria-live="polite" className="mt-2 space-y-1 text-sm leading-relaxed">
                <p className="font-medium text-foreground">{angleLabel(angleId)}</p>
                <p className="text-xs text-muted-foreground">{tr(a.label)} → {tr(vertex.label)} → {tr(c.label)}</p>
              </figcaption>
            </figure>
            <div className="grid min-w-0 grid-cols-1 content-start gap-2 sm:grid-cols-2"
              role="group" aria-label={tr("角度位置選項")}>
              {ANGLE_DEFS.map((def, index) => (
                <button key={def.id} type="button" data-angle-choice={def.id} aria-pressed={angleId === def.id}
                  onClick={() => onAngleChange(def.id)}
                  className={cn("flex min-h-11 items-start gap-2 rounded-lg border px-2.5 py-2.5 text-left text-xs leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    angleId === def.id ? "border-target-gold/60 bg-target-gold/10 text-foreground" : "border-border/60 text-muted-foreground hover:bg-accent/30")}
                >
                  <span className="numeral w-5 shrink-0 font-semibold text-target-gold">{index + 1}</span>
                  <span className="min-w-0">{tr(def.label)}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {tr("面向你：圖右為身體左側。金色線段標示所選角度。")}
            {" "}{tr("示意圖不代表建議姿勢或角度範圍。")}
          </p>
        </div>
      )}
    </section>
  );
}
