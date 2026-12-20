import { describe, expect, it } from "vitest";

import { circuitToAscii, circuitToQiskitCode, simulateCircuit } from "@/lib/quantum";
import type { CircuitGate } from "@/lib/quantum";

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
  });

  it("creates a Bell pair with equal probability on 00 and 11", () => {
    const gates: CircuitGate[] = [
      { id: 1, kind: "H", target: 0 },
      { id: 2, kind: "CNOT", control: 0, target: 1 },
    ];
    const result = simulateCircuit(2, gates, 512);

    expect(result.probabilities).toEqual([
      { bitstring: "00", probability: 0.4999999999999999 },
      { bitstring: "01", probability: 0 },
      { bitstring: "10", probability: 0 },
      { bitstring: "11", probability: 0.4999999999999999 },
    ]);
    expect(Object.keys(result.counts).sort()).toEqual(["00", "11"]);
    expect((result.counts["00"] ?? 0) + (result.counts["11"] ?? 0)).toBe(512);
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
    const result = simulateCircuit(2, [
      { id: 1, kind: "X", target: 0 },
      { id: 2, kind: "SWAP", control: 0, target: 1 },
    ]);

    expect(result.counts).toEqual({ "10": 512 });
  });

  it("generates V2 sampler code with the requested measurements and counts path", () => {
    const code = circuitToQiskitCode(2, [
      { id: 1, kind: "H", target: 0 },
      { id: 2, kind: "CNOT", control: 0, target: 1 },
    ], 1024);

    expect(code).toContain("qc.measure_all()\n");
    expect(code).toContain("StatevectorSampler().run([qc], shots=1024).result()");
    expect(code).toContain('result[0].data["meas"].get_counts()');
    expect(code).not.toContain("execute(");
    expect(code).not.toContain("Aer");
  });

  it("renders qubit wire labels and gate order in the ASCII preview", () => {
    const preview = circuitToAscii(2, [{ id: 1, kind: "CNOT", control: 0, target: 1 }]);

    expect(preview).toContain("q0: |0> ──●──");
    expect(preview).toContain("q1: |0> ──X──");
  });

  it("rejects circuits outside the studio qubit limit", () => {
    expect(() => simulateCircuit(4, [])).toThrow("The studio supports one to three qubits.");
  });
});