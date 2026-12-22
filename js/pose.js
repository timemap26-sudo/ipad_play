// 角色姿勢：33 個點沿用 MediaPipe 編號，座標為「背對鏡頭的角色」：+x 螢幕右、+y 上、-z 前方。
import { Vector3 } from '../vendor/three/three.module.min.js';

export const P = { nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, ixL: 19, ixR: 20, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28 };
export const newPose = () => Array.from({ length: 33 }, () => new Vector3());

const d = new Vector3(), pole = new Vector3();
// 兩段骨頭的 IK：由根部、目標求中間關節
export function ik(root, target, a, b, poleDir, outMid, outEnd) {
  d.subVectors(target, root);
  const len = Math.min(Math.max(d.length(), 0.05), (a + b) * 0.995);
  d.normalize();
  const along = (a * a - b * b + len * len) / (2 * len);
  const off = Math.sqrt(Math.max(0, a * a - along * along));
  pole.copy(poleDir).addScaledVector(d, -poleDir.dot(d)).normalize();
  outMid.copy(root).addScaledVector(d, along).addScaledVector(pole, off);
  outEnd.copy(root).addScaledVector(d, len);
}

const v1 = new Vector3(), v2 = new Vector3(), poleL = new Vector3(-0.6, -1, 0.3), poleR = new Vector3(0.6, -1, 0.3), kneePole = new Vector3(0, 0, -1);
/** 用幾個直覺參數組出一個姿勢（對手、觸控模式用） */
export function makePose(out, { hr = [0.3, 0.1, -0.15], hl = [-0.3, 0.1, -0.15], lean = 0, crouch = 0, twist = 0, stance = 0.2, stepL = 0, stepR = 0, pitch = 0 } = {}) {
  const hipY = -crouch * 0.3, c = Math.cos(twist), s = Math.sin(twist);
  const set = (i, x, y, z) => out[i].set(x * c + z * s, y, -x * s + z * c);
  const sx = lean * 0.45, sy = hipY + 0.5 - crouch * 0.06, sz = -pitch * 0.35 - crouch * 0.12;
  set(P.hipL, -0.11, hipY, 0); set(P.hipR, 0.11, hipY, 0);
  set(P.shL, -0.19 + sx, sy - lean * 0.06, sz); set(P.shR, 0.19 + sx, sy + lean * -0.06, sz);
  set(P.nose, sx * 1.15, sy + 0.24, sz - 0.13); set(P.earL, -0.08 + sx * 1.15, sy + 0.26, sz); set(P.earR, 0.08 + sx * 1.15, sy + 0.26, sz);
  ik(out[P.shL], v1.set(hl[0], hl[1], hl[2]), 0.28, 0.26, poleL, out[P.elL], out[P.wrL]);
  ik(out[P.shR], v2.set(hr[0], hr[1], hr[2]), 0.28, 0.26, poleR, out[P.elR], out[P.wrR]);
  out[P.ixL].copy(out[P.wrL]); out[P.ixR].copy(out[P.wrR]);
  ik(out[P.hipL], v1.set(-stance, -0.86, stepL), 0.44, 0.44, kneePole, out[P.knL], out[P.anL]);
  ik(out[P.hipR], v2.set(stance, -0.86, stepR), 0.44, 0.44, kneePole, out[P.knR], out[P.anR]);
  return out;
}
