import { ANGLE_DEFS, angleDef, type AngleId } from "./angles";

export type ReferencePoint = { x: number; y: number; label: string };

/**
 * Original front-view illustration, not live measurements or recommended posture.
 * Landmark IDs follow MediaPipe; the subject's left is the viewer's right.
 * Reference: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker
 * ANGLE_DEFS remains the single source for the 16 selectable angle triplets.
 */
export const JOINT_REFERENCE_POINTS: Record<number, ReferencePoint> = {
  11: { x: 225, y: 125, label: "左肩" },
  12: { x: 135, y: 125, label: "右肩" },
  13: { x: 269, y: 186, label: "左肘" },
  14: { x: 91, y: 186, label: "右肘" },
  15: { x: 287, y: 252, label: "左手腕" },
  16: { x: 73, y: 252, label: "右手腕" },
  19: { x: 302, y: 271, label: "左食指" },
  20: { x: 58, y: 271, label: "右食指" },
  23: { x: 211, y: 256, label: "左髖" },
  24: { x: 149, y: 256, label: "右髖" },
  25: { x: 234, y: 340, label: "左膝" },
  26: { x: 126, y: 340, label: "右膝" },
  27: { x: 227, y: 426, label: "左腳踝" },
  28: { x: 133, y: 426, label: "右腳踝" },
  31: { x: 256, y: 451, label: "左腳掌前端" },
  32: { x: 104, y: 451, label: "右腳掌前端" },
};

export const JOINT_REFERENCE_CONNECTIONS: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [15, 19],
  [12, 14], [14, 16], [16, 20], [11, 23],
  [12, 24], [23, 24], [23, 25], [25, 27],
  [27, 31], [24, 26], [26, 28], [28, 32],
];

const LABEL_POSITIONS: Record<number, { x: number; y: number }> = {
  11: { x: 286, y: 116 }, 12: { x: 74, y: 116 },
  13: { x: 316, y: 181 }, 14: { x: 44, y: 181 },
  15: { x: 333, y: 245 }, 16: { x: 27, y: 245 },
  23: { x: 276, y: 292 }, 24: { x: 84, y: 292 },
  25: { x: 282, y: 347 }, 26: { x: 78, y: 347 },
  27: { x: 278, y: 427 }, 28: { x: 82, y: 427 },
};

/** One marker per anatomical vertex; shoulder/hip markers list both choices. */
export const JOINT_REFERENCE_LOCATIONS = Object.entries(LABEL_POSITIONS).map(([key, labelPosition]) => {
  const landmark = Number(key);
  const choices = ANGLE_DEFS.flatMap((def, index) =>
    def.points[1] === landmark ? [{ id: def.id, number: index + 1 }] : [],
  );
  return { landmark, point: JOINT_REFERENCE_POINTS[landmark], labelPosition, choices };
});

export function jointReferenceGeometry(id: AngleId) {
  const def = angleDef(id);
  if (!def) throw new Error(`Unknown reference angle: ${id}`);
  const [a, vertex, c] = def.points.map(index => JOINT_REFERENCE_POINTS[index]);
  if (!a || !vertex || !c) throw new Error(`Missing reference point: ${id}`);

  const start = Math.atan2(a.y - vertex.y, a.x - vertex.x);
  const end = Math.atan2(c.y - vertex.y, c.x - vertex.x);
  let turn = end - start;
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  const radius = Math.min(24, Math.hypot(a.x - vertex.x, a.y - vertex.y) * 0.4,
    Math.hypot(c.x - vertex.x, c.y - vertex.y) * 0.4);
  const arcStart = { x: vertex.x + radius * Math.cos(start), y: vertex.y + radius * Math.sin(start) };
  const arcEnd = { x: vertex.x + radius * Math.cos(end), y: vertex.y + radius * Math.sin(end) };
  const arc = `A ${radius} ${radius} 0 0 ${turn >= 0 ? 1 : 0} ${arcEnd.x} ${arcEnd.y}`;
  return {
    def, a, vertex, c,
    arcPath: `M ${arcStart.x} ${arcStart.y} ${arc}`,
    wedgePath: `M ${vertex.x} ${vertex.y} L ${arcStart.x} ${arcStart.y} ${arc} Z`,
  };
}
