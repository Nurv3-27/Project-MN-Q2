export type SingleQubitGate = "H" | "X" | "Y" | "Z" | "S" | "T";
export type TwoQubitGate = "CNOT" | "CZ" | "SWAP";
export type GateKind = SingleQubitGate | TwoQubitGate;

export interface CircuitGate {
  id: number;
  kind: GateKind;
  target: number;
  control?: number;
}

export interface ComplexAmplitude {
  re: number;
  im: number;
}

export interface OutcomeProbability {
  bitstring: string;
  probability: number;
}

export interface CircuitSimulation {
  stateVector: ComplexAmplitude[];
  probabilities: OutcomeProbability[];
  counts: Record<string, number>;
  gateCount: number;
  depth: number;
  shots: number;
}

const TWO_QUBIT_GATES = new Set<TwoQubitGate>(["CNOT", "CZ", "SWAP"]);
const SQRT_HALF = 1 / Math.sqrt(2);

function multiplyByPhase(value: ComplexAmplitude, phase: ComplexAmplitude): ComplexAmplitude {
  return {
    re: value.re * phase.re - value.im * phase.im,
    im: value.re * phase.im + value.im * phase.re,
  };
}

function applySingleQubitGate(
  amplitudes: ComplexAmplitude[],
  kind: SingleQubitGate,
  target: number,
): void {
  const mask = 1 << target;

  for (let index = 0; index < amplitudes.length; index += 1) {
    if ((index & mask) !== 0) continue;

    const pairedIndex = index | mask;
    const zeroAmplitude = amplitudes[index];
    const oneAmplitude = amplitudes[pairedIndex];
    if (!zeroAmplitude || !oneAmplitude) continue;

    let nextZero = zeroAmplitude;
    let nextOne = oneAmplitude;

    switch (kind) {
      case "H":
        nextZero = {
          re: (zeroAmplitude.re + oneAmplitude.re) * SQRT_HALF,
          im: (zeroAmplitude.im + oneAmplitude.im) * SQRT_HALF,
        };
        nextOne = {
          re: (zeroAmplitude.re - oneAmplitude.re) * SQRT_HALF,
          im: (zeroAmplitude.im - oneAmplitude.im) * SQRT_HALF,
        };
        break;
      case "X":
        nextZero = oneAmplitude;
        nextOne = zeroAmplitude;
        break;
      case "Y":
        nextZero = { re: oneAmplitude.im, im: -oneAmplitude.re };
        nextOne = { re: -zeroAmplitude.im, im: zeroAmplitude.re };
        break;
      case "Z":
        nextOne = { re: -oneAmplitude.re, im: -oneAmplitude.im };
        break;
      case "S":
        nextOne = multiplyByPhase(oneAmplitude, { re: 0, im: 1 });
        break;
      case "T": {
        const angle = Math.PI / 4;
        nextOne = multiplyByPhase(oneAmplitude, {
          re: Math.cos(angle),
          im: Math.sin(angle),
        });
        break;
      }
    }

    amplitudes[index] = nextZero;
    amplitudes[pairedIndex] = nextOne;
  }
}

function applyTwoQubitGate(
  amplitudes: ComplexAmplitude[],
  gate: CircuitGate & { control: number },
): void {
  const controlMask = 1 << gate.control;
  const targetMask = 1 << gate.target;

  for (let index = 0; index < amplitudes.length; index += 1) {
    const controlIsOne = (index & controlMask) !== 0;
    const targetIsOne = (index & targetMask) !== 0;

    if (gate.kind === "CZ") {
      if (!controlIsOne || !targetIsOne) continue;
      const amplitude = amplitudes[index];
      if (amplitude) amplitudes[index] = { re: -amplitude.re, im: -amplitude.im };
      continue;
    }

    if (gate.kind === "CNOT") {
      if (!controlIsOne || targetIsOne) continue;
      const pairedIndex = index ^ targetMask;
      const first = amplitudes[index];
      const second = amplitudes[pairedIndex];
      if (first && second) {
        amplitudes[index] = second;
        amplitudes[pairedIndex] = first;
      }
      continue;
    }

    if (gate.kind === "SWAP" && !controlIsOne && targetIsOne) {
      const pairedIndex = index ^ controlMask ^ targetMask;
      const first = amplitudes[index];
      const second = amplitudes[pairedIndex];
      if (first && second) {
        amplitudes[index] = second;
        amplitudes[pairedIndex] = first;
      }
    }
  }
}

function bitstringFor(index: number, qubits: number): string {
  return index.toString(2).padStart(qubits, "0");
}

function makeSeededRandom(qubits: number, gates: CircuitGate[], seedOffset: number): () => number {
  let seed = (0x811c9dc5 ^ seedOffset) >>> 0;
  const circuitKey = `${qubits}|${gates
    .map((gate) => `${gate.kind}:${gate.control ?? "-"}:${gate.target}`)
    .join(";")}`;

  for (const character of circuitKey) {
    seed ^= character.charCodeAt(0);
    seed = Math.imul(seed, 0x01000193) >>> 0;
  }

  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x1_0000_0000;
  };
}

function sampleCounts(
  probabilities: OutcomeProbability[],
  shots: number,
  random: () => number,
): Record<string, number> {
  const counts: Record<string, number> = {};

  for (let shot = 0; shot < shots; shot += 1) {
    const roll = random();
    let cumulative = 0;
    let selected = probabilities[probabilities.length - 1]?.bitstring ?? "0";

    for (const outcome of probabilities) {
      cumulative += outcome.probability;
      if (roll < cumulative) {
        selected = outcome.bitstring;
        break;
      }
    }

    counts[selected] = (counts[selected] ?? 0) + 1;
  }

  return counts;
}

function circuitDepth(qubits: number, gates: CircuitGate[]): number {
  const lastLayer = Array.from({ length: qubits }, () => 0);
  let depth = 0;

  for (const gate of gates) {
    const controlLayer = gate.control === undefined ? 0 : (lastLayer[gate.control] ?? 0);
    const layer = Math.max(lastLayer[gate.target] ?? 0, controlLayer) + 1;
    lastLayer[gate.target] = layer;
    if (gate.control !== undefined) lastLayer[gate.control] = layer;
    depth = Math.max(depth, layer);
  }

  return depth;
}

function validateCircuit(qubits: number, gates: CircuitGate[]): void {
  if (!Number.isInteger(qubits) || qubits < 1 || qubits > 3) {
    throw new RangeError("The studio supports one to three qubits.");
  }

  for (const gate of gates) {
    if (!Number.isInteger(gate.target) || gate.target < 0 || gate.target >= qubits) {
      throw new RangeError("A gate target must refer to a qubit in this circuit.");
    }

    if (TWO_QUBIT_GATES.has(gate.kind as TwoQubitGate)) {
      if (
        gate.control === undefined ||
        !Number.isInteger(gate.control) ||
        gate.control < 0 ||
        gate.control >= qubits ||
        gate.control === gate.target
      ) {
        throw new RangeError("Two-qubit gates need two different qubits in this circuit.");
      }
    }
  }
}

export function simulateCircuit(
  qubits: number,
  gates: CircuitGate[],
  shots = 512,
  seedOffset = 0,
): CircuitSimulation {
  validateCircuit(qubits, gates);

  const amplitudes = Array.from({ length: 1 << qubits }, (): ComplexAmplitude => ({ re: 0, im: 0 }));
  amplitudes[0] = { re: 1, im: 0 };

  for (const gate of gates) {
    if (TWO_QUBIT_GATES.has(gate.kind as TwoQubitGate)) {
      if (gate.control === undefined) continue;
      applyTwoQubitGate(amplitudes, { ...gate, control: gate.control });
    } else {
      applySingleQubitGate(amplitudes, gate.kind as SingleQubitGate, gate.target);
    }
  }

  const probabilities = amplitudes.map((amplitude, index) => ({
    bitstring: bitstringFor(index, qubits),
    probability: amplitude.re * amplitude.re + amplitude.im * amplitude.im,
  }));
  const normalizedShots = Math.max(1, Math.floor(shots));

  return {
    stateVector: amplitudes,
    probabilities,
    counts: sampleCounts(probabilities, normalizedShots, makeSeededRandom(qubits, gates, seedOffset)),
    gateCount: gates.length,
    depth: circuitDepth(qubits, gates),
    shots: normalizedShots,
  };
}

export function circuitToAscii(qubits: number, gates: CircuitGate[]): string {
  validateCircuit(qubits, gates);
  const rows = Array.from({ length: qubits }, (_, wire) => {
    const slots = gates.map((gate) => {
      if (gate.kind === "CNOT" || gate.kind === "CZ" || gate.kind === "SWAP") {
        const control = gate.control ?? 0;
        const lower = Math.min(control, gate.target);
        const upper = Math.max(control, gate.target);
        if (wire === control) return gate.kind === "SWAP" ? "──×──" : "──●──";
        if (wire === gate.target) {
          return gate.kind === "CNOT" ? "──X──" : gate.kind === "CZ" ? "──●──" : "──×──";
        }
        if (wire > lower && wire < upper) return "──│──";
        return "─────";
      }

      return wire === gate.target ? `──${gate.kind}──` : "─────";
    });

    return `q${wire}: |0> ${slots.join(" ") || "────"}`;
  });

  return rows.join("\n");
}

const AMPLITUDE_EPSILON = 1e-9;

function formatScalar(value: number): string {
  const rounded = Number(value.toFixed(3));
  return String(rounded);
}

export function littleEndianKetLabel(qubits: number): string {
  validateCircuit(qubits, []);
  const labels = Array.from({ length: qubits }, (_, index) => `q${qubits - 1 - index}`);
  return `|${labels.join(" ")}⟩`;
}

export function formatComplexAmplitude(amplitude: ComplexAmplitude): string {
  const re = Math.abs(amplitude.re) < AMPLITUDE_EPSILON ? 0 : amplitude.re;
  const im = Math.abs(amplitude.im) < AMPLITUDE_EPSILON ? 0 : amplitude.im;

  if (re === 0 && im === 0) return "0";
  if (im === 0) return re < 0 ? `−${formatScalar(Math.abs(re))}` : formatScalar(re);
  if (re === 0) {
    if (Math.abs(Math.abs(im) - 1) < 1e-6) return im < 0 ? "−i" : "i";
    return im < 0 ? `−${formatScalar(Math.abs(im))}i` : `${formatScalar(im)}i`;
  }

  const rePart = re < 0 ? `−${formatScalar(Math.abs(re))}` : formatScalar(re);
  const imPart = im < 0 ? `−${formatScalar(Math.abs(im))}i` : `+${formatScalar(im)}i`;
  return `${rePart}${imPart}`;
}

export function formatDiracStatevector(stateVector: ComplexAmplitude[], qubits: number): string {
  validateCircuit(qubits, []);
  const terms: string[] = [];

  stateVector.forEach((amplitude, index) => {
    const magnitudeSquared = amplitude.re * amplitude.re + amplitude.im * amplitude.im;
    if (magnitudeSquared < AMPLITUDE_EPSILON) return;

    const ket = `|${bitstringFor(index, qubits)}⟩`;
    const re = Math.abs(amplitude.re) < AMPLITUDE_EPSILON ? 0 : amplitude.re;
    const im = Math.abs(amplitude.im) < AMPLITUDE_EPSILON ? 0 : amplitude.im;
    const isFirst = terms.length === 0;

    if (im === 0) {
      const negative = re < 0;
      const absRe = Math.abs(re);
      const coeff = Math.abs(absRe - 1) < 1e-6 ? "" : formatScalar(absRe);
      const prefix = isFirst ? (negative ? "−" : "") : negative ? " − " : " + ";
      terms.push(`${prefix}${coeff}${ket}`);
      return;
    }

    if (re === 0) {
      const negative = im < 0;
      const absIm = Math.abs(im);
      const coeff = Math.abs(absIm - 1) < 1e-6 ? "i" : `${formatScalar(absIm)}i`;
      const prefix = isFirst ? (negative ? "−" : "") : negative ? " − " : " + ";
      terms.push(`${prefix}${coeff}${ket}`);
      return;
    }

    const prefix = isFirst ? "" : " + ";
    terms.push(`${prefix}(${formatComplexAmplitude(amplitude)})${ket}`);
  });

  return terms.join("") || `|${"0".repeat(qubits)}⟩`;
}

export function circuitToQiskitCode(
  qubits: number,
  gates: CircuitGate[],
  shots: number,
): string {
  validateCircuit(qubits, gates);
  const lines = [
    "from qiskit import QuantumCircuit",
    "from qiskit.primitives import StatevectorSampler",
    "",
    `qc = QuantumCircuit(${qubits})`,
  ];

  for (const gate of gates) {
    if (gate.kind === "CNOT") lines.push(`qc.cx(${gate.control}, ${gate.target})`);
    else if (gate.kind === "CZ") lines.push(`qc.cz(${gate.control}, ${gate.target})`);
    else if (gate.kind === "SWAP") lines.push(`qc.swap(${gate.control}, ${gate.target})`);
    else lines.push(`qc.${gate.kind.toLowerCase()}(${gate.target})`);
  }

  lines.push(
    "qc.measure_all()",
    "",
    `result = StatevectorSampler().run([qc], shots=${Math.floor(shots)}).result()`,
    'counts = result[0].data["meas"].get_counts()',
    "print(counts)",
  );

  return lines.join("\n");
}