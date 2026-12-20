import { describe, expect, it } from "vitest";

import {
  circuitToAscii,
  circuitToQiskitCode,
  formatComplexAmplitude,
  formatDiracStatevector,
  littleEndianKetLabel,
  simulateCircuit,
  type CircuitGate,
} from "@/lib/quantum";

describe("client-side Qiskit circuit simulator", () => {
  it("keeps Qiskit little-endian bitstrings with q0 on the right", () => {
    const result = simulateCircuit(2, [{ id: 1, kind: "X", target: 0 }], 64);

    expect(result.probabilities).toEqual([
      { bitstring: "00", probability: 0 },
      { bitstring: "01", probability: 1 },
      { bitstring: "10", probability: 0 },
      { bitstring: "11", probability: 0 },
    ]);
    expect(result.counts).toEqual({ "01": 64 });
    expect(littleEndianKetLabel(3)).toBe("|q2 q1 q0⟩");
  });

  it("creates a Bell pair with equal probability on 00 and 11", () => {
    const gates: CircuitGate[] = [
      { id: 1, kind: "H", target: 0 },
      { id: 2, kind: "CNOT", control: 0, target: 1 },
    ];
    const result = simulateCircuit(2, gates, 512);

    expect(result.probabilities[0]?.probability).toBeCloseTo(0.5, 10);
    expect(result.probabilities[3]?.probability).toBeCloseTo(0.5, 10);
    expect(Object.keys(result.counts).sort()).toEqual(["00", "11"]);
    expect((result.counts["00"] ?? 0) + (result.counts["11"] ?? 0)).toBe(512);
    expect(formatDiracStatevector(result.stateVector, 2)).toBe("0.707|00⟩ + 0.707|11⟩");
  });

  it("creates a 3-qubit GHZ state across |000⟩ and |111⟩", () => {
    const result = simulateCircuit(
      3,
      [
        { id: 1, kind: "H", target: 0 },
        { id: 2, kind: "CNOT", control: 0, target: 1 },
        { id: 3, kind: "CNOT", control: 1, target: 2 },
      ],
      256,
    );

    expect(result.probabilities[0]?.bitstring).toBe("000");
    expect(result.probabilities[0]?.probability).toBeCloseTo(0.5, 10);
    expect(result.probabilities[7]?.bitstring).toBe("111");
    expect(result.probabilities[7]?.probability).toBeCloseTo(0.5, 10);
    expect(formatDiracStatevector(result.stateVector, 3)).toBe("0.707|000⟩ + 0.707|111⟩");
  });

  it("models phase gates (Z, S, T, Y, CZ) and interference accurately", () => {
    // H -> Z -> H equals X, collapsing |0⟩ to |1⟩ with 100% probability
    const hzh = simulateCircuit(
      1,
      [
        { id: 1, kind: "H", target: 0 },
        { id: 2, kind: "Z", target: 0 },
        { id: 3, kind: "H", target: 0 },
      ],
      128,
    );
    expect(hzh.counts).toEqual({ "1": 128 });

    // S squared equals Z, and T squared equals S
    const ht4h = simulateCircuit(
      1,
      [
        { id: 1, kind: "H", target: 0 },
        { id: 2, kind: "T", target: 0 },
        { id: 3, kind: "T", target: 0 },
        { id: 4, kind: "S", target: 0 },
        { id: 5, kind: "H", target: 0 },
      ],
      128,
    );
    expect(ht4h.counts).toEqual({ "1": 128 });

    // Y|0⟩ = i|1⟩
    const yZero = simulateCircuit(1, [{ id: 1, kind: "Y", target: 0 }], 64);
    expect(formatComplexAmplitude(yZero.stateVector[1]!)).toBe("i");
    expect(formatDiracStatevector(yZero.stateVector, 1)).toBe("i|1⟩");

    // CZ phase kickback: X(q0), H(q1), CZ(q0, q1), H(q1) -> |11⟩
    const czKick = simulateCircuit(
      2,
      [
        { id: 1, kind: "X", target: 0 },
        { id: 2, kind: "H", target: 1 },
        { id: 3, kind: "CZ", control: 0, target: 1 },
        { id: 4, kind: "H", target: 1 },
      ],
      64,
    );
    expect(czKick.counts).toEqual({ "11": 64 });
  });

  it("counts circuit depth by parallel wire layers", () => {
    const result = simulateCircuit(2, [
      { id: 1, kind: "H", target: 0 },
      { id: 2, kind: "X", target: 1 },
      { id: 3, kind: "CNOT", control: 0, target: 1 },
    ]);

    expect(result.gateCount).toBe(3);
    expect(result.depth).toBe(2);
  });

  it("applies SWAP once to each exchanged basis state", () => {
    const result = simulateCircuit(
      2,
      [
        { id: 1, kind: "X", target: 0 },
        { id: 2, kind: "SWAP", control: 0, target: 1 },
      ],
      512,
    );

    expect(result.counts).toEqual({ "10": 512 });
  });

  it("generates V2 sampler code for all supported gates with exact counts path", () => {
    const code = circuitToQiskitCode(
      3,
      [
        { id: 1, kind: "H", target: 0 },
        { id: 2, kind: "X", target: 1 },
        { id: 3, kind: "Y", target: 2 },
        { id: 4, kind: "Z", target: 0 },
        { id: 5, kind: "S", target: 1 },
        { id: 6, kind: "T", target: 2 },
        { id: 7, kind: "CNOT", control: 0, target: 1 },
        { id: 8, kind: "CZ", control: 1, target: 2 },
        { id: 9, kind: "SWAP", control: 0, target: 2 },
      ],
      1024,
    );

    expect(code).toContain("qc.h(0)");
    expect(code).toContain("qc.x(1)");
    expect(code).toContain("qc.y(2)");
    expect(code).toContain("qc.z(0)");
    expect(code).toContain("qc.s(1)");
    expect(code).toContain("qc.t(2)");
    expect(code).toContain("qc.cx(0, 1)");
    expect(code).toContain("qc.cz(1, 2)");
    expect(code).toContain("qc.swap(0, 2)");
    expect(code).toContain("qc.measure_all()\n");
    expect(code).toContain("StatevectorSampler().run([qc], shots=1024).result()");
    expect(code).toContain('result[0].data["meas"].get_counts()');
    expect(code).not.toContain("execute(");
    expect(code).not.toContain("Aer");
    expect(code).not.toContain("BasicAer");
    expect(code).not.toContain("result.get_counts()");
  });

  it("renders aligned column widths across single-qubit and multi-qubit ASCII previews", () => {
    const preview = circuitToAscii(3, [
      { id: 1, kind: "H", target: 0 },
      { id: 2, kind: "CNOT", control: 0, target: 2 },
      { id: 3, kind: "SWAP", control: 1, target: 2 },
    ]);
    const lines = preview.split("\n");

    expect(lines[0]).toBe("q0: |0> ──H── ──●── ─────");
    expect(lines[1]).toBe("q1: |0> ───── ──│── ──×──");
    expect(lines[2]).toBe("q2: |0> ───── ──X── ──×──");
    expect(lines[0]?.length).toBe(lines[1]?.length);
    expect(lines[1]?.length).toBe(lines[2]?.length);
  });

  it("rejects circuits outside the studio qubit limit", () => {
    expect(() => simulateCircuit(4, [])).toThrow("The studio supports one to three qubits.");
  });
});
