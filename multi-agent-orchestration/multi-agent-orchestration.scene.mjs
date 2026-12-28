import * as THREE from "three";
import {
  createStudioStage,
  boxPlate,
  baseMount,
  flowRibbon,
  strut,
  tile,
  lettering,
} from "../../.agents/skills/visualize/src/studio/engine-a.ts";

/**
 * Multi-Agent Orchestration — 3D Tactile Control Board (Engine A)
 *
 * Physical Braun/Rams architectural tabletop board with ceramic agent modules,
 * brushed metal risers, and animated GLSL flow ribbons showing Sequential,
 * Concurrent, Handoff, Supervisor, and Evaluator-Optimizer topologies.
 */

const COLORS = {
  1: 0x2563eb, // Sequential: cobalt
  2: 0x0d9488, // Concurrent: teal
  3: 0xd69624, // Handoff: gold
  4: 0xe05a1e, // Supervisor: orange
};
const EMBER = 0xef4444;
const TEAL = 0x0d9488;
const CLAY_LIGHT = 0xf1f0ea;
const CLAY_MID = 0xd6d4cc;
const INK_DARK = 0x1f2328;
const INK_LIGHT = 0xffffff;

const CAMERA_PRESETS = {
  hero: { pos: [0.4, 6.8, 8.6], target: [0, -0.25, 0.1] },
  overview: { pos: [0.0, 7.2, 8.8], target: [0, -0.25, 0.1] },
  topology: { pos: [0.2, 8.4, 6.2], target: [0, -0.15, 0.0] },
  eval_loop: { pos: [1.8, 6.2, 7.6], target: [0.8, -0.15, 0.5] },
};

export function mount(canvas, ctx = {}) {
  const stage = createStudioStage(canvas, {
    theme: ctx.theme === "dark" ? "dark" : "light",
    frustumSize: 9.2,
    cameraMode: "ortho",
    gtao: true,
    gtaoIntensity: 0.52,
    gtaoRadius: 0.32,
    cameraPresets: CAMERA_PRESETS,
    initialCamera: "overview",
  });

  const root = new THREE.Group();
  stage.scene.add(root);

  // Architectural base mount + beveled control board
  root.add(baseMount({ y: -1.15, radius: 6.4 }));
  const board = boxPlate({
    w: 11.6,
    h: 0.24,
    d: 5.4,
    tone: "clayDark",
    finish: "panelSeams",
    bevel: 0.06,
  });
  board.position.set(0, -1.0, 0.15);
  root.add(board);

  // Helper to create a mounted ceramic tile with a metal riser to the board
  function makeModule(id, text, w, h, color, ink = INK_DARK) {
    const group = new THREE.Group();
    const t = tile({ text, width: w, height: h, depth: 0.44, color, ink, letters: 0.24, round: 0.12 });
    t.group.rotation.x = -0.35; // Tilted slightly toward viewer for crisp legibility
    group.add(t.group);

    const riser = strut({ from: [0, -0.2, 0], to: [0, -1.05, 0], r: 0.07, tone: "graphite", finish: "brushed" });
    group.add(riser);

    root.add(group);
    stage.registerPart(id, group, { anchor: [0, 0.55, 0] });
    return { group, tile: t };
  }

  const inputMod = makeModule("input_node", "任务输入", 1.55, 1.05, CLAY_LIGHT, INK_DARK);
  inputMod.group.position.set(-4.5, 0.15, 0);

  const coordMod = makeModule("coord_node", "编排器", 1.7, 1.15, COLORS[4], INK_LIGHT);
  coordMod.group.position.set(-2.2, 0.22, 0);

  const workerMods = [];
  for (let i = 0; i < 5; i++) {
    const mod = makeModule(`worker_${i}`, `智能体 ${i + 1}`, 1.4, 0.92, CLAY_LIGHT, INK_DARK);
    workerMods.push(mod);
  }

  const evalMod = makeModule("eval_node", "评估器", 1.55, 0.96, TEAL, INK_LIGHT);
  evalMod.group.position.set(2.1, 0.2, 1.65);

  const outputMod = makeModule("output_node", "聚合输出", 1.65, 1.05, CLAY_LIGHT, INK_DARK);
  outputMod.group.position.set(4.5, 0.15, 0);

  // Front Execution Telemetry Rail
  const railGroup = new THREE.Group();
  railGroup.position.set(0, -0.78, 2.35);
  const railBar = boxPlate({ w: 8.6, h: 0.34, d: 0.52, tone: "clayMid", finish: "brushed", bevel: 0.05 });
  railGroup.add(railBar);
  const railLabel = lettering({
    text: "顺序流水线 · 3 次调用 · 延迟 6s",
    width: 8.2,
    height: 0.38,
    letters: 0.22,
    ink: INK_DARK,
  });
  railLabel.mesh.position.set(0, 0.18, 0.02);
  railLabel.mesh.rotation.x = -Math.PI / 2;
  railGroup.add(railLabel.mesh);
  root.add(railGroup);
  stage.registerPart("exec_rail", railGroup, { anchor: [0, 0.45, 0] });

  // Dynamic flow ribbons group
  const flowGroup = new THREE.Group();
  root.add(flowGroup);
  let activeRibbons = [];
  let lastSig = "";

  function rebuildFlows(pattern, workers, criticRounds, failureMode) {
    const sig = `${pattern}|${workers}|${criticRounds}|${failureMode}`;
    if (sig === lastSig) return;
    lastSig = sig;

    for (const r of activeRibbons) {
      flowGroup.remove(r.group);
    }
    activeRibbons = [];

    const accent = COLORS[pattern] || COLORS[1];
    const addRibbon = (pts, color = accent, speed = 1.2) => {
      const rb = flowRibbon({
        curves: [pts],
        radius: 0.06,
        color,
        speed,
        particleCount: 16,
        opacity: 0.85,
      });
      flowGroup.add(rb.group);
      activeRibbons.push(rb);
    };

    if (pattern === 1) {
      // Sequential chain
      const pts = [inputMod.group.position, ...workerMods.slice(0, workers).map((m) => m.group.position), outputMod.group.position];
      for (let i = 0; i < pts.length - 1; i++) {
        const blocked = failureMode && i >= 2;
        const p0 = pts[i];
        const p1 = pts[i + 1];
        addRibbon(
          [
            [p0.x + 0.55, 0.18, p0.z],
            [(p0.x + p1.x) * 0.5, 0.35, (p0.z + p1.z) * 0.5],
            [p1.x - 0.55, 0.18, p1.z],
          ],
          blocked ? EMBER : accent,
          blocked ? 0.15 : 1.3
        );
      }
    } else if (pattern === 2 || pattern === 4) {
      // Fan-out / Supervisor
      addRibbon([
        [inputMod.group.position.x + 0.6, 0.18, 0],
        [-3.35, 0.35, 0],
        [coordMod.group.position.x - 0.65, 0.2, 0],
      ]);
      for (let i = 0; i < workers; i++) {
        const wPos = workerMods[i].group.position;
        const isFailed = failureMode && i === 1;
        addRibbon(
          [
            [coordMod.group.position.x + 0.65, 0.2, 0],
            [(coordMod.group.position.x + wPos.x) * 0.5, 0.42, wPos.z * 0.5],
            [wPos.x - 0.55, 0.2, wPos.z],
          ],
          isFailed ? EMBER : accent,
          1.35
        );
        const dest = criticRounds > 0 ? evalMod.group.position : outputMod.group.position;
        addRibbon(
          [
            [wPos.x + 0.55, 0.2, wPos.z],
            [(wPos.x + dest.x) * 0.5, 0.38, (wPos.z + dest.z) * 0.5],
            [dest.x - 0.6, 0.18, dest.z],
          ],
          isFailed ? EMBER : accent,
          isFailed ? 0.15 : 1.35
        );
      }
    } else if (pattern === 3) {
      // Handoff routing
      addRibbon([
        [inputMod.group.position.x + 0.6, 0.18, 0],
        [-3.35, 0.35, 0],
        [coordMod.group.position.x - 0.65, 0.2, 0],
      ]);
      const w0 = workerMods[0].group.position;
      const w1 = workerMods[1].group.position;
      addRibbon([
        [coordMod.group.position.x + 0.65, 0.2, 0],
        [-0.9, 0.4, w0.z * 0.5],
        [w0.x - 0.55, 0.2, w0.z],
      ]);
      addRibbon([
        [w0.x + 0.55, 0.2, w0.z],
        [(w0.x + w1.x) * 0.5, 0.42, w0.z],
        [w1.x - 0.55, 0.2, w1.z],
      ]);
      addRibbon([
        [w1.x + 0.55, 0.2, w1.z],
        [3.3, 0.36, w1.z * 0.5],
        [outputMod.group.position.x - 0.6, 0.18, 0],
      ]);
    }

    if (criticRounds > 0) {
      // Evaluator to output & feedback arc back to coordinator/worker_0
      addRibbon(
        [
          [evalMod.group.position.x + 0.6, 0.2, evalMod.group.position.z],
          [3.4, 0.34, evalMod.group.position.z * 0.5],
          [outputMod.group.position.x - 0.5, 0.18, 0.2],
        ],
        TEAL,
        1.2
      );
      const backTarget = pattern === 1 ? workerMods[0].group.position : coordMod.group.position;
      addRibbon(
        [
          [evalMod.group.position.x - 0.6, 0.2, evalMod.group.position.z],
          [0.0, 0.85, 1.9],
          [backTarget.x, 0.25, backTarget.z + 0.4],
        ],
        failureMode ? EMBER : TEAL,
        1.4
      );
    }
  }

  function syncScene(sim = {}) {
    const pattern = Math.max(1, Math.min(4, Math.round(Number(sim.pattern ?? 1))));
    const workers = Math.max(2, Math.min(5, Math.round(Number(sim.workers ?? 3))));
    const criticRounds = Math.max(0, Math.min(3, Math.round(Number(sim.criticRounds ?? 0))));
    const failureMode = Math.round(Number(sim.failureMode ?? 0)) === 1;
    const accent = COLORS[pattern] || COLORS[1];

    // Coordinator visibility & label
    const hasCoord = pattern !== 1;
    coordMod.group.userData.hiddenBySim = !hasCoord;
    if (hasCoord) {
      const cLabel = pattern === 2 ? "并行扇出" : pattern === 3 ? "意图路由" : "主管调度";
      coordMod.tile.write(cLabel, INK_LIGHT);
      coordMod.tile.paint(accent);
    }

    // Position workers by pattern
    for (let i = 0; i < 5; i++) {
      const mod = workerMods[i];
      const enabled = i < workers;
      mod.group.userData.hiddenBySim = !enabled;
      if (!enabled) continue;

      const isFailed = failureMode && i === 1;
      const isHandoffStandby = pattern === 3 && i >= 2;
      if (pattern === 1) {
        const startX = -2.3;
        const endX = 2.3;
        const x = workers > 1 ? startX + (i * (endX - startX)) / (workers - 1) : 0;
        mod.group.position.set(x, 0.18, 0);
      } else if (pattern === 2 || pattern === 4) {
        const spanZ = Math.min(2.7, (workers - 1) * 0.88);
        const z = workers > 1 ? -spanZ * 0.5 + (i * spanZ) / (workers - 1) : 0;
        mod.group.position.set(0.75, 0.18, z - 0.15);
      } else if (pattern === 3) {
        if (i === 0) mod.group.position.set(0.1, 0.18, -0.85);
        else if (i === 1) mod.group.position.set(2.15, 0.18, -0.85);
        else mod.group.position.set(0.1 + (i - 2) * 1.55, 0.12, 0.95);
      }

      mod.tile.write(isFailed ? "节点异常" : `智能体 ${i + 1}`, isFailed || !isHandoffStandby ? INK_LIGHT : INK_DARK);
      mod.tile.paint(isFailed ? EMBER : isHandoffStandby ? CLAY_MID : accent);
    }

    // Evaluator visibility
    evalMod.group.userData.hiddenBySim = criticRounds <= 0;
    if (criticRounds > 0) {
      evalMod.tile.write(`评估 ×${criticRounds}`, INK_LIGHT);
      evalMod.tile.paint(failureMode ? EMBER : TEAL);
    }

    // Output status
    const outBlocked = failureMode && pattern === 1;
    outputMod.tile.write(outBlocked ? "流水线中断" : "聚合输出", outBlocked ? INK_LIGHT : INK_DARK);
    outputMod.tile.paint(outBlocked ? EMBER : CLAY_LIGHT);

    // Rail readout
    const pName = pattern === 1 ? "顺序流水线" : pattern === 2 ? "并行分发" : pattern === 3 ? "路由接力" : "主管调度";
    const calls = Math.round(Number(sim.totalCalls ?? workers));
    const lat = Number(sim.totalLatency ?? 0).toFixed(1).replace(/\.0$/, "");
    const qual = Math.round(Number(sim.qualityScore ?? 80));
    railLabel.write(`${pName} · ${calls} 次调用 · 延迟 ${lat}s · 质量 ${qual} 分`, INK_DARK);

    rebuildFlows(pattern, workers, criticRounds, failureMode);
  }

  return {
    engineKind: "A",
    getRegisteredIds() {
      return stage.getRegisteredIds();
    },
    getCameraPresets() {
      return stage.getCameraPresets();
    },
    setFocus(ids, accents) {
      stage.setFocus(ids, accents);
    },
    setReveal(ids) {
      stage.setReveal(ids);
    },
    setCamera(preset, zoom) {
      stage.goToCamera(preset || "overview", zoom);
    },
    resetCamera() {
      stage.resetCamera();
    },
    setTheme(theme) {
      stage.setTheme(theme === "dark" ? "dark" : "light");
    },
    resize() {
      stage.resize();
    },
    getCalloutPos(targetId) {
      return stage.projectAnchor(targetId);
    },
    update(dt, sim = {}) {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
      syncScene(sim);
      for (const r of activeRibbons) r.update(safeDt, { speed: 1.0 });
      stage.render(safeDt);
    },
  };
}

globalThis.STUDIO_SCENE = { mount };
