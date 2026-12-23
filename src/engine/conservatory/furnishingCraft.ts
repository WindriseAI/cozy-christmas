import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const { sin, cos, PI, abs, exp, sqrt } = Math;
export const turn = 2 * PI;
export const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export type Point = [number, number, number];
export type Profile = [number, number][];
export type Finish = T.Material;
export const box = (w: number, h: number, d: number, r: number, segments = 2) =>
  new RoundedBoxGeometry(w, h, d, segments, r);

export function oval(x: number, y: number, z: number, n = 20) {
  return new T.SphereGeometry(1, n, Math.max(6, Math.floor(n * .67))).scale(x, y, z);
}

export function turned(profile: Profile, sides = 40) {
  return new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), sides);
}

export function wire(points: Point[], radius: number, steps = 24, sides = 7, loop = false) {
  const curve = new T.CatmullRomCurve3(points.map(p => vec(...p)), loop);
  return new T.TubeGeometry(curve, steps, radius, sides, loop);
}

export function grid(cols: number, rows: number, sample: (u: number, t: number) => T.Vector3) {
  const surface = new T.PlaneGeometry(1, 1, cols, rows);
  const { position, uv } = surface.attributes;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const k = j * (cols + 1) + i;
      const p = sample(i / cols, j / rows);
      position.setXYZ(k, p.x, p.y, p.z);
      uv.setXY(k, i / cols, j / rows);
    }
  }
  surface.computeVertexNormals();
  return surface;
}

export function randomStream(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function paint(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function own<M extends T.Material>(mat: M, texture: T.Texture) {
  mat.addEventListener('dispose', () => texture.dispose());
  return mat;
}

type Grain = 'ash' | 'knit' | 'nap' | 'linen' | 'pewter' | 'silk' | 'paper';

const swatchCache = new Map<Grain, T.CanvasTexture>();

// Tileable neutral swatches. The dye and occlusion are per vertex, so even
// differently coloured pieces of cloth can share one material and one draw.
function swatch(grain: Grain) {
  const hit = swatchCache.get(grain);
  if (hit) return hit;
  const rand = randomStream(3221);
  const size = 256;
  const tex = paint(size, ctx => {
    const data = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = turn * x / size, v = turn * y / size;
        let light = 238 + (rand() - .5) * 25;
        if (grain === 'paper') {
          light += 6 * sin(16*u+3*sin(v)) + 5 * cos(37*v+sin(u)) + 35*(rand()-.5) - 6;
        } else if (grain === 'ash') {
          const knot = exp(-((x - 103) ** 2 / 2900 + (y - 169) ** 2 / 155));
          const ring = 13 * v + 2 * sin(3 * v + sin(u)) + .8 * sin(2 * u + v) + (y - 169) * knot;
          light += 12 * sin(ring) - 38 * Math.pow(.5 + .5 * cos(ring), 9)
            - 49 * knot ** 5 + 9 * sin(ring * 5 + 2 * sin(4 * u)) - 12;
        } else if (grain === 'linen') {
          light += 13 * sin(47 * u) * cos(46 * v) + 7 * cos(93 * u) + 9 * sin(92 * v) - 10;
        } else if (grain === 'nap') {
          light += 8 * sin(u * 19 + sin(14 * v)) + 15 * sin(u * 83 + sin(38 * v) * 3)
            + (rand() - .5) * 53 - 11;
        } else if (grain === 'silk') {
          light += 9 * cos(68 * u) + 6 * sin(11 * u + .6 * cos(v)) + 5 * cos(91 * v);
        } else if (grain === 'pewter') {
          light += 13 * sin(7 * u + sin(9 * v)) * sin(8 * v + cos(11 * u))
            + 12 * sin(v * 33 + sin(28 * u)) + (rand() - .5) * 34;
        } else if (grain === 'knit') {
          light -= 69;
        }
        const index = (size * y + x) * 4;
        data.data[index] = data.data[index + 1] = data.data[index + 2] = light;
        data.data[index + 3] = 255;
      }
    }
    ctx.putImageData(data, 0, 0);
    if (grain === 'knit') {
      ctx.lineCap = 'round';
      for (let x = 0; x <= size; x += 16) {
        for (let y = -16; y <= size; y += 16) {
          for (const s of [-1, 1]) {
            for (const [dy, weight, tone] of [[2, 8, 119], [0, 7, 207], [-1, 4, 233], [-2, 1, 255]]) {
              ctx.beginPath();
              ctx.moveTo(x + s, y + dy + 14);
              ctx.quadraticCurveTo(x + 6 * s, y + dy + 8, x + 4 * s, y + dy);
              ctx.strokeStyle = 'rgb(' + tone + ',' + tone + ',' + tone + ')';
              ctx.lineWidth = weight;
              ctx.stroke();
            }
          }
        }
      }
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 2;
  tex.dispose = () => {};
  swatchCache.set(grain, tex);
  return tex;
}

export function finish(roughness: number, metalness = 0, grain?: Grain, both = false) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true, roughness, metalness, side: both ? T.DoubleSide : T.FrontSide,
  });
  if (grain) {
    const tex = swatch(grain);
    mat.map = tex;
    if (grain !== 'paper' && grain !== 'silk') {
      mat.bumpMap = tex;
      mat.bumpScale = grain === 'knit' ? .36 : .13;
    }
  }
  return mat;
}

type Shade = (p: T.Vector3, color: T.Color) => void;
type Contact = [x: number, z: number, rx: number, rz: number, density: number];

export class Bench {
  readonly group = new T.Group();
  private batches = new Map<Finish, T.BufferGeometry[]>();

  add(mat: Finish, part: T.BufferGeometry, tint: number, x = 0, y = 0, z = 0, shade?: Shade) {
    const positions = part.getAttribute('position');
    const colors = new Float32Array(positions.count * 3);
    const base = new T.Color(tint);
    const color = new T.Color();
    const p = new T.Vector3();
    for (let i = 0; i < positions.count; i++) {
      color.copy(base);
      if (shade) shade(p.fromBufferAttribute(positions, i), color);
      color.toArray(colors, i * 3);
    }
    part.setAttribute('color', new T.BufferAttribute(colors, 3));
    if (!part.index) {
      const indices = new Uint32Array(positions.count);
      for (let i = 0; i < indices.length; i++) indices[i] = i;
      part.setIndex(new T.BufferAttribute(indices, 1));
    }
    part.translate(x, y, z);
    if (!this.batches.has(mat)) this.batches.set(mat, []);
    this.batches.get(mat)!.push(part);
  }

  // Transform an entire assembly before batching, including its piping and fasteners.
  assemble(build: () => void, yaw: number, x: number, y: number, z: number, roll = 0) {
    const start = new Map<Finish, number>();
    this.batches.forEach((parts, mat) => start.set(mat, parts.length));
    build();
    this.batches.forEach((parts, mat) => {
      for (let i = start.get(mat) ?? 0; i < parts.length; i++) {
        parts[i].rotateZ(roll).rotateY(yaw).translate(x, y, z);
      }
    });
  }

  shadow(width: number, depth: number, contacts: Contact[]) {
    const map = paint(128, ctx => {
      ctx.translate(64, 64);
      ctx.scale(128 / width, 128 / depth);
      for (const [x, z, rx, rz, density] of contacts) {
        ctx.save();
        ctx.translate(x, z);
        ctx.scale(rx, rz);
        ctx.globalAlpha = density;
        const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        fade.addColorStop(0, '#120801');
        fade.addColorStop(.5, 'rgba(18,8,1,.8)');
        fade.addColorStop(.78, 'rgba(18,8,1,.31)');
        fade.addColorStop(1, 'rgba(18,8,1,0)');
        ctx.fillStyle = fade;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
    });
    const material = own(new T.MeshBasicMaterial({
      map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
      polygonOffsetUnits: -1, toneMapped: false,
    }), map);
    const plane = new T.Mesh(new T.PlaneGeometry(width, depth).rotateX(-PI / 2), material);
    plane.position.y = .36;
    plane.raycast = () => {};
    plane.renderOrder = -1;
    this.group.add(plane);
  }

  complete() {
    let floor = Infinity;
    const meshes: T.Mesh[] = [];
    for (const [material, parts] of this.batches) {
      const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
      if (parts.length > 1) parts.forEach(p => p.dispose());
      geometry.computeBoundingBox();
      floor = Math.min(floor, geometry.boundingBox!.min.y);
      const mesh = new T.Mesh(geometry, material);
      if (material.blending === T.AdditiveBlending) mesh.raycast = () => {};
      meshes.push(mesh);
      this.group.add(mesh);
    }
    // Rotated soft paws and bent runners can dip just below their nominal foot.
    for (const mesh of meshes) mesh.position.y = -floor;
    this.batches.clear();
    return this.group;
  }
}
