import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CourseApp } from "@/components/course-app";
import { learningModules, migrationCards, quizQuestions } from "@/lib/learning-content";
import { circuitToQiskitCode } from "@/lib/quantum";

const FORBIDDEN_PATTERNS = [
  /\bexecute\s*\(/,
  /from\s+qiskit\s+import\s+[^#\n]*\bAer\b/,
  /\bAer\.get_backend\b/,
  /\bBasicAer\b/,
  /\bresult\.get_counts\s*\(/,
  /\bIBMQ\b/,
];

function expectZeroDeprecatedApis(snippet: string, label: string) {
  for (const pattern of FORBIDDEN_PATTERNS) {
    expect(snippet, `Deprecated API matched ${pattern} in ${label}`).not.toMatch(pattern);
  }
}

describe("Qiskit 2.6.3 curriculum & deprecated-API audit", () => {
  it("contains all 6 required Qiskit 2.6.3 learning modules with zero deprecated APIs", () => {
    expect(learningModules).toHaveLength(6);

    for (const mod of learningModules) {
      expectZeroDeprecatedApis(mod.code, `Module ${mod.id}: ${mod.title}`);
    }

    expect(learningModules[0]?.code).toContain("venv");
    expect(learningModules[0]?.code).toContain("qiskit==2.6.3");
    expect(learningModules[1]?.code).toContain("QuantumCircuit");
    expect(learningModules[1]?.code).toContain("qc.draw()");
    expect(learningModules[2]?.code).toContain("Statevector.from_instruction");
    expect(learningModules[2]?.trap).toContain("|q1 q0⟩");
    expect(learningModules[3]?.code).toContain("StatevectorSampler");
    expect(learningModules[3]?.code).toContain("StatevectorEstimator");
    expect(learningModules[3]?.code).toContain('result[0].data["meas"].get_counts()');
    expect(learningModules[4]?.code).toContain("generate_preset_pass_manager");
    expect(learningModules[5]?.code).toContain("QiskitRuntimeService");
    expect(learningModules[5]?.code).toContain("SamplerV2");
    expect(learningModules[5]?.code).toContain('result[0].data["meas"].get_counts()');
  });

  it("audits all Cheat Sheet fixed snippets and Quiz code snippets for zero deprecated APIs", () => {
    expect(migrationCards.length).toBeGreaterThanOrEqual(6);
    for (const card of migrationCards) {
      expectZeroDeprecatedApis(card.fix, `Cheat Sheet fix: ${card.title}`);
    }

    expect(quizQuestions).toHaveLength(10);
    for (const question of quizQuestions) {
      expectZeroDeprecatedApis(question.code, `Quiz Q${question.id}: ${question.topic}`);
      expect(question.options).toHaveLength(4);
      expect(question.answer).toBeGreaterThanOrEqual(0);
      expect(question.answer).toBeLessThan(4);
      expect(question.explanation.length).toBeGreaterThan(10);
    }

    const generated = circuitToQiskitCode(2, [{ id: 1, kind: "H", target: 0 }], 512);
    expectZeroDeprecatedApis(generated, "CircuitStudio generated code");
  });

  it("supports end-to-end interactions across all four views", () => {
    render(<CourseApp />);

    // 1. Learning path progress & studio handoff
    expect(screen.getByRole("progressbar", { name: "Learning path progress" })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    fireEvent.click(screen.getByRole("button", { name: /Mark complete/i }));
    expect(screen.getByRole("progressbar", { name: "Learning path progress" })).toHaveAttribute(
      "aria-valuenow",
      "1",
    );

    // Module 2 is now active; jump straight to Circuit Studio with its Bell preset
    fireEvent.click(screen.getByRole("button", { name: /Open Bell circuit in Studio/i }));
    expect(screen.getByRole("region", { name: "Interactive circuit studio" })).toBeInTheDocument();

    // 2. Circuit Studio: presets, 1 -> 2 qubit recovery, Undo, Reset, and generated Qiskit 2.6.3 code
    fireEvent.click(screen.getByRole("button", { name: /GHZ state/i }));
    expect(screen.getByLabelText("Statevector")).toHaveTextContent("0.707|000⟩ + 0.707|111⟩");

    // Switch to 1 qubit and select CNOT -> offers 1-click switch to 2 qubits with distinct wires
    fireEvent.click(screen.getByRole("button", { name: /^1$/ }));
    fireEvent.click(screen.getByRole("button", { name: "CNOT" }));
    fireEvent.click(screen.getByRole("button", { name: /Switch to 2 qubits/i }));
    const addCnot = screen.getByRole("button", { name: /Add CNOT/i });
    expect(addCnot).not.toBeDisabled();
    fireEvent.click(addCnot);

    // Undo restores previous state, Reset clears gates
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset circuit" }));
    expect(screen.getByText(/No gates placed yet/i)).toBeInTheDocument();

    // 3. Cheat Sheet search & filter
    fireEvent.click(screen.getByRole("button", { name: /Cheat sheet/i }));
    const searchInput = screen.getByRole("searchbox", { name: "Search cheat sheet" });
    fireEvent.change(searchInput, { target: { value: "BasicAer" } });
    expect(screen.getByText(/Importing Aer or BasicAer backends/i)).toBeInTheDocument();

    // 4. Quizzes: answer all 10 questions and verify score summary
    fireEvent.click(screen.getByRole("button", { name: /Quizzes/i }));
    for (let index = 0; index < quizQuestions.length; index += 1) {
      const question = quizQuestions[index]!;
      const buttons = screen.getAllByRole("button").filter((btn) =>
        btn.className.includes("answer-option"),
      );
      fireEvent.click(buttons[question.answer]!);
      expect(screen.getByRole("status")).toHaveTextContent("That’s it.");
      fireEvent.click(
        screen.getByRole("button", {
          name: index === quizQuestions.length - 1 ? /See your score/i : /Next question/i,
        }),
      );
    }
    expect(screen.getByText(/Perfect 10\/10/i)).toBeInTheDocument();
  });
});
