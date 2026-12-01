import {
  Skia,
  TileMode,
  type SkCanvas,
  type SkImage,
} from '@shopify/react-native-skia';
import type { TransitionPhoto } from '@asaddevworld/interaction-lab';

type Pt = [number, number];

interface Layer {
  points: Pt[];
  color: string;
  smooth?: boolean;
}

export interface Scene {
  title: string;
  place: string;
  sky: string[];
  orb: { x: number; y: number; r: number; color: string };
  layers: Layer[];
  /** Small lit windows or stars, as [x, y, size] in unit coordinates. */
  sparks?: [number, number, number][];
}

export const SCENES: Scene[] = [
  {
    title: 'Dune Dusk',
    place: 'Sand sea, late evening',
    sky: ['#2B1B4A', '#B6476B', '#F6A55C'],
    orb: { x: 0.3, y: 0.56, r: 0.13, color: '#FFE2A1' },
    layers: [
      {
        points: [
          [0, 0.74],
          [0.3, 0.63],
          [0.62, 0.78],
          [1, 0.66],
        ],
        color: '#C9643F',
        smooth: true,
      },
      {
        points: [
          [0, 0.9],
          [0.42, 0.79],
          [0.8, 0.9],
          [1, 0.84],
        ],
        color: '#7E3328',
        smooth: true,
      },
    ],
  },
  {
    title: 'Alpine Morning',
    place: 'High pass, first light',
    sky: ['#6FA8DC', '#CDE6F5', '#F6F1E4'],
    orb: { x: 0.76, y: 0.22, r: 0.07, color: '#FFF6D6' },
    layers: [
      {
        points: [
          [0, 0.6],
          [0.18, 0.36],
          [0.36, 0.55],
          [0.56, 0.26],
          [0.78, 0.52],
          [1, 0.38],
        ],
        color: '#5A6E8C',
      },
      {
        points: [
          [0, 0.7],
          [0.3, 0.56],
          [0.55, 0.68],
          [0.8, 0.58],
          [1, 0.66],
        ],
        color: '#3D5A73',
      },
      {
        points: [
          [0, 0.84],
          [0.5, 0.74],
          [1, 0.86],
        ],
        color: '#3E8E5A',
        smooth: true,
      },
    ],
  },
  {
    title: 'Harbour Night',
    place: 'Old port, after midnight',
    sky: ['#04060E', '#14224A', '#2E3F7A'],
    orb: { x: 0.74, y: 0.2, r: 0.06, color: '#F4F1DE' },
    layers: [
      {
        points: [
          [0, 0.62],
          [0.08, 0.62],
          [0.08, 0.5],
          [0.18, 0.5],
          [0.18, 0.42],
          [0.27, 0.42],
          [0.27, 0.56],
          [0.4, 0.56],
          [0.4, 0.36],
          [0.5, 0.36],
          [0.5, 0.52],
          [0.63, 0.52],
          [0.63, 0.45],
          [0.75, 0.45],
          [0.75, 0.58],
          [0.88, 0.58],
          [0.88, 0.48],
          [1, 0.48],
          [1, 0.62],
        ],
        color: '#0D1326',
      },
      {
        points: [
          [0, 0.66],
          [1, 0.66],
        ],
        color: '#0A1838',
      },
    ],
    sparks: [
      [0.12, 0.54, 0.008],
      [0.22, 0.46, 0.008],
      [0.44, 0.42, 0.008],
      [0.46, 0.48, 0.008],
      [0.68, 0.5, 0.008],
      [0.93, 0.53, 0.008],
      [0.3, 0.12, 0.004],
      [0.52, 0.2, 0.003],
      [0.15, 0.25, 0.003],
      [0.9, 0.1, 0.004],
    ],
  },
  {
    title: 'Lagoon Noon',
    place: 'Reef shallows, midday',
    sky: ['#1E9CC4', '#73D2E0', '#E6F7F2'],
    orb: { x: 0.2, y: 0.18, r: 0.08, color: '#FFFFFF' },
    layers: [
      {
        points: [
          [0, 0.62],
          [1, 0.62],
        ],
        color: '#0E7490',
      },
      {
        points: [
          [0.42, 0.63],
          [0.56, 0.53],
          [0.68, 0.56],
          [0.8, 0.63],
        ],
        color: '#2F7A4A',
        smooth: true,
      },
      {
        points: [
          [0, 0.82],
          [0.5, 0.78],
          [1, 0.84],
        ],
        color: '#22A6B3',
        smooth: true,
      },
    ],
  },
];

function drawLayer(canvas: SkCanvas, layer: Layer, w: number, h: number) {
  const b = Skia.PathBuilder.Make();
  const pts = layer.points.map(([x, y]): Pt => [x * w, y * h]);
  const first = pts[0]!;
  b.moveTo(first[0], h).lineTo(first[0], first[1]);
  for (let i = 1; i < pts.length; i++) {
    if (layer.smooth) {
      // Curve through midpoints so hills read as soft dunes rather than peaks.
      const [px, py] = pts[i - 1]!;
      const [x, y] = pts[i]!;
      b.quadTo(px, py, (px + x) / 2, (py + y) / 2);
      if (i === pts.length - 1) {
        b.lineTo(x, y);
      }
    } else {
      b.lineTo(pts[i]![0], pts[i]![1]);
    }
  }
  b.lineTo(pts[pts.length - 1]![0], h).close();
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(layer.color));
  canvas.drawPath(b.build(), paint);
}

/** Paints a scene into a raster image at `scale` pixels per point. Returns null if no surface is available. */
export function renderScene(
  scene: Scene,
  w: number,
  h: number,
  scale: number
): SkImage | null {
  const surface = Skia.Surface.Make(
    Math.round(w * scale),
    Math.round(h * scale)
  );
  if (!surface) {
    return null;
  }
  const canvas = surface.getCanvas();
  canvas.scale(scale, scale);

  const sky = Skia.Paint();
  sky.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: 0 },
      { x: 0, y: h * 0.75 },
      scene.sky.map((c) => Skia.Color(c)),
      null,
      TileMode.Clamp
    )
  );
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), sky);

  const glow = Skia.Paint();
  const o = scene.orb;
  const r = o.r * Math.min(w, h);
  glow.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: o.x * w, y: o.y * h },
      r * 2.6,
      [Skia.Color(o.color), Skia.Color('rgba(255,255,255,0)')],
      [0.3, 1],
      TileMode.Clamp
    )
  );
  canvas.drawCircle(o.x * w, o.y * h, r * 2.6, glow);

  const solid = Skia.Paint();
  solid.setAntiAlias(true);
  solid.setColor(Skia.Color(o.color));
  canvas.drawCircle(o.x * w, o.y * h, r, solid);

  scene.layers.forEach((layer) => drawLayer(canvas, layer, w, h));

  const spark = Skia.Paint();
  spark.setAntiAlias(true);
  spark.setColor(Skia.Color('#FFD98A'));
  (scene.sparks ?? []).forEach(([x, y, s]) =>
    canvas.drawCircle(x * w, y * h, s * w, spark)
  );

  surface.flush();
  return surface.makeImageSnapshot();
}

/** The scenes as ImageTransitions photos, painted at whatever size the frame asks for. */
export const PHOTOS: TransitionPhoto[] = SCENES.map((scene) => ({
  title: scene.title,
  place: scene.place,
  image: (w: number, h: number, scale: number) =>
    renderScene(scene, w, h, scale),
}));
