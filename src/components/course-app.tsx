import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  ExternalLink,
  FileSearch,
  FlaskConical,
  Gauge,
  Lightbulb,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Undo2,
  Zap,
} from "lucide-react";

import {
  learningModules,
  migrationCards,
  quizQuestions,
  type LessonStudioPreset,
} from "@/lib/learning-content";
import {
  circuitToAscii,
  circuitToQiskitCode,
  formatComplexAmplitude,
  formatDiracStatevector,
  littleEndianKetLabel,
  simulateCircuit,
  type CircuitGate,
  type GateKind,
} from "@/lib/quantum";

type ViewName = "learn" | "studio" | "cheatsheet" | "quiz";
type ThemeName = "dark" | "light";

interface CircuitSnapshot {
  qubits: number;
  gates: CircuitGate[];
}

interface ExternalStudioLoad {
  nonce: number;
  qubits: number;
  gates: CircuitGate[];
}

const views: { id: ViewName; label: string; icon: typeof BookOpen }[] = [
  { id: "learn", label: "Learning path", icon: BookOpen },
  { id: "studio", label: "Circuit studio", icon: FlaskConical },
  { id: "cheatsheet", label: "Cheat sheet", icon: FileSearch },
  { id: "quiz", label: "Quizzes", icon: CircleHelp },
];

const gateChoices: GateKind[] = ["H", "X", "Y", "Z", "S", "T", "CNOT", "CZ", "SWAP"];
const gateDescriptions: Record<GateKind, string> = {
  H: "Hadamard · create an even superposition (|0⟩ ± |1⟩)/√2",
  X: "Pauli-X · flip |0⟩ and |1⟩",
  Y: "Pauli-Y · bit-flip with ±i phase change",
  Z: "Pauli-Z · phase-flip |1⟩ → −|1⟩",
  S: "S · quarter-turn (+i) phase gate on |1⟩",
  T: "T · eighth-turn (e^(iπ/4)) phase gate on |1⟩",
  CNOT: "Controlled-X · flip target wire when control is 1",
  CZ: "Controlled-Z · add −1 phase when both wires are 1",
  SWAP: "SWAP · exchange two qubit states",
};

function initialBellCircuit(): CircuitGate[] {
  return [
    { id: 1, kind: "H", target: 0 },
    { id: 2, kind: "CNOT", control: 0, target: 1 },
  ];
}

function renderInlineCode(text: string): ReactNode {
  const parts = text.split(/`([^`]+)`/g);
  if (parts.length === 1) return text;

  return parts.map((segment, index) =>
    index % 2 === 1 ? (
      <code key={index} className="inline-code">
        {segment}
      </code>
    ) : (
      <Fragment key={index}>{segment}</Fragment>
    ),
  );
}

async function writeTextToClipboard(value: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall back to a temporary textarea in restricted iframe contexts.
  }

  try {
    if (typeof document === "undefined") return false;
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "true");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function formatPercentage(probability: number): string {
  const percent = probability * 100;
  if (Math.abs(percent - Math.round(percent)) < 0.05) {
    return `${Math.round(percent)}%`;
  }
  return `${percent.toFixed(1)}%`;
}

function formatGateChip(gate: CircuitGate): string {
  if (gate.control !== undefined) {
    const connector = gate.kind === "SWAP" ? "↔" : "→";
    return `${gate.kind} q${gate.control}${connector}q${gate.target}`;
  }
  return `${gate.kind}(q${gate.target})`;
}

function CopyButton({ value, label = "Copy code" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [value]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    const ok = await writeTextToClipboard(value);
    setCopied(ok);
  }

  return (
    <button
      className="copy-button"
      onClick={copy}
      type="button"
      aria-label={copied ? "Copied" : label}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

function CodeBlock({ code, label = "Python · Qiskit 2.6.3" }: { code: string; label?: string }) {
  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span className="code-language">
          <span className="language-dot" />
          {label}
        </span>
        <CopyButton value={code} />
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function BrandHeader({
  theme,
  onToggleTheme,
}: {
  theme: ThemeName;
  onToggleTheme: () => void;
}) {
  return (
    <header className="topbar">
      <a className="wordmark" href="#top" aria-label="Project MN Q2 home">
        <span>PROJECT</span>
        <strong>MN Q2</strong>
      </a>
      <div className="topbar-meta">
        <span className="status-dot" />
        QISKIT FIELD NOTES <span className="meta-divider">/</span> SDK 2.6.3
      </div>
      <button
        className="theme-toggle"
        onClick={onToggleTheme}
        type="button"
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      >
        {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
      </button>
    </header>
  );
}

function CourseIntro({ completedCount }: { completedCount: number }) {
  const progress = (completedCount / learningModules.length) * 100;

  return (
    <section className="intro-section" id="top">
      <div className="intro-copy">
        <div className="eyebrow">
          <span className="eyebrow-line" />
          FIRST-YEAR CSE <span className="eyebrow-slash">/</span> QUANTUM COMPUTING
        </div>
        <h1>
          Make quantum
          <br />
          <span>click.</span>
        </h1>
        <p className="intro-description">
          Small experiments. Real Qiskit. A clearer picture of what each qubit is doing.
        </p>
      </div>
      <div className="progress-card">
        <div className="progress-topline">
          <span>YOUR LEARNING PATH</span>
          <span className="progress-fraction">
            {completedCount}
            <span> / {learningModules.length}</span>
          </span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Learning path progress"
          aria-valuenow={completedCount}
          aria-valuemin={0}
          aria-valuemax={learningModules.length}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="progress-caption">
          <span>
            {completedCount === 0
              ? "A good place to begin."
              : completedCount === learningModules.length
                ? "All 6 modules completed!"
                : `${completedCount} module${completedCount === 1 ? "" : "s"} in the bag.`}
          </span>
          <span>
            6 modules <span className="progress-clock">· about 35 min</span>
          </span>
        </div>
      </div>
    </section>
  );
}

function ViewNavigation({
  activeView,
  onChange,
}: {
  activeView: ViewName;
  onChange: (view: ViewName) => void;
}) {
  return (
    <nav className="view-navigation" aria-label="Course views">
      {views.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={`view-tab${activeView === id ? " is-active" : ""}`}
          onClick={() => onChange(id)}
          aria-current={activeView === id ? "page" : undefined}
        >
          <Icon size={16} strokeWidth={1.8} />
          <span>{label}</span>
        </button>
      ))}
      <div className="nav-spacer" />
      <span className="course-chip">
        <Sparkles size={13} /> HANDS-ON COURSE
      </span>
    </nav>
  );
}

function LearningView({
  activeModule,
  onSelect,
  completed,
  onToggleComplete,
  onOpenInStudio,
}: {
  activeModule: number;
  onSelect: (id: number) => void;
  completed: number[];
  onToggleComplete: (id: number) => void;
  onOpenInStudio: (preset: LessonStudioPreset) => void;
}) {
  const module = learningModules[activeModule - 1] ?? learningModules[0];
  if (!module) return null;
  const isCompleted = completed.includes(module.id);

  return (
    <section className="learning-layout" aria-label="Learning path modules">
      <aside className="module-rail">
        <div className="rail-heading">
          <span>THE COURSE</span>
          <span className="rail-count">0{learningModules.length}</span>
        </div>
        <div className="module-list">
          {learningModules.map((item) => {
            const isComplete = completed.includes(item.id);
            const isCurrent = item.id === activeModule;
            return (
              <button
                key={item.id}
                className={`module-item${isCurrent ? " is-current" : ""}${isComplete ? " is-complete" : ""}`}
                onClick={() => onSelect(item.id)}
                type="button"
                aria-current={isCurrent ? "step" : undefined}
              >
                <span className="module-marker">
                  {isComplete ? (
                    <Check size={13} />
                  ) : (
                    <span>{String(item.id).padStart(2, "0")}</span>
                  )}
                </span>
                <span className="module-item-copy">
                  <span className="module-item-title">{item.title}</span>
                  <span className="module-item-meta">
                    {item.label} <span>·</span> {item.minutes}
                  </span>
                </span>
                {isCurrent ? <ChevronRight className="module-chevron" size={15} /> : null}
              </button>
            );
          })}
        </div>
        <div className="rail-note">
          <Lightbulb size={15} />
          <span>One idea at a time. Open the Circuit studio whenever you want to test it live.</span>
        </div>
      </aside>

      <article className="lesson-card">
        <div className="lesson-card-top">
          <span className="lesson-number">MODULE {String(module.id).padStart(2, "0")}</span>
          <span className="lesson-time">
            <span className="time-dot" />
            {module.minutes}
          </span>
        </div>
        <h2>{module.title}</h2>
        <p className="lesson-intuition">{renderInlineCode(module.intuition)}</p>
        <div className="concept-note">
          <span className="concept-icon">
            <Sparkles size={16} />
          </span>
          <span>{renderInlineCode(module.takeaway)}</span>
        </div>
        <CodeBlock code={module.code} label={module.codeLabel ?? "Python · Qiskit 2.6.3"} />
        <div className="trap-callout">
          <div className="trap-icon">
            <Zap size={16} />
          </div>
          <div>
            <span className="trap-label">COMMON BEGINNER TRAP</span>
            <p>{renderInlineCode(module.trap)}</p>
          </div>
        </div>
        {module.studioPreset || module.link ? (
          <div className="lesson-links-row">
            {module.studioPreset ? (
              <button
                type="button"
                className="reference-link"
                onClick={() => module.studioPreset && onOpenInStudio(module.studioPreset)}
              >
                <FlaskConical size={14} />
                {module.studioPreset.label}
                <ArrowRight size={14} />
              </button>
            ) : null}
            {module.link ? (
              <a className="reference-link" href={module.link} target="_blank" rel="noreferrer">
                IBM Quantum Open Plan guide <ExternalLink size={14} />
              </a>
            ) : null}
          </div>
        ) : null}
        <div className="lesson-footer">
          <button
            type="button"
            className="text-button"
            onClick={() => onSelect(Math.max(1, activeModule - 1))}
            disabled={activeModule === 1}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <button
            type="button"
            className={`complete-button${isCompleted ? " is-done" : ""}`}
            onClick={() => onToggleComplete(module.id)}
          >
            {isCompleted ? (
              <>
                <CheckCircle2 size={16} /> Completed
              </>
            ) : (
              <>
                Mark complete <Check size={15} />
              </>
            )}
          </button>
          <button
            type="button"
            className="text-button next-button"
            onClick={() => onSelect(Math.min(learningModules.length, activeModule + 1))}
            disabled={activeModule === learningModules.length}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      </article>
    </section>
  );
}

function MiniMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
}) {
  return (
    <div className="mini-metric">
      <span className="mini-metric-icon">
        <Icon size={15} />
      </span>
      <span className="mini-metric-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function CircuitStudio({ externalLoad }: { externalLoad: ExternalStudioLoad | null }) {
  const [qubits, setQubits] = useState(2);
  const [gates, setGates] = useState<CircuitGate[]>(initialBellCircuit);
  const [history, setHistory] = useState<CircuitSnapshot[]>([]);
  const [shots, setShots] = useState(512);
  const [runNumber, setRunNumber] = useState(0);
  const [selectedGate, setSelectedGate] = useState<GateKind>("H");
  const [control, setControl] = useState(0);
  const [target, setTarget] = useState(1);
  const [selectedWire, setSelectedWire] = useState(0);

  useEffect(() => {
    if (!externalLoad) return;
    setQubits(externalLoad.qubits);
    setGates(externalLoad.gates);
    setHistory([]);
    setSelectedWire(0);
    setControl(0);
    setTarget(externalLoad.qubits > 1 ? 1 : 0);
  }, [externalLoad]);

  const simulation = useMemo(
    () => simulateCircuit(qubits, gates, shots, runNumber),
    [qubits, gates, shots, runNumber],
  );
  const script = useMemo(() => circuitToQiskitCode(qubits, gates, shots), [qubits, gates, shots]);
  const ascii = useMemo(() => circuitToAscii(qubits, gates), [qubits, gates]);
  const diracKet = useMemo(
    () => formatDiracStatevector(simulation.stateVector, qubits),
    [simulation.stateVector, qubits],
  );
  const endianLabel = useMemo(() => littleEndianKetLabel(qubits), [qubits]);
  const twoQubit = selectedGate === "CNOT" || selectedGate === "CZ" || selectedGate === "SWAP";

  function syncWireSelection(nextQubits: number) {
    setSelectedWire((current) => Math.min(current, nextQubits - 1));
    const clampedControl = Math.min(control, nextQubits - 1);
    let clampedTarget = Math.min(target, nextQubits - 1);
    if (nextQubits > 1 && clampedControl === clampedTarget) {
      clampedTarget = clampedControl === 0 ? 1 : 0;
    }
    setControl(clampedControl);
    setTarget(clampedTarget);
  }

  function commitCircuit(nextGates: CircuitGate[], nextQubits = qubits) {
    setHistory((previous) => [...previous.slice(-19), { qubits, gates }]);
    setGates(nextGates);
    setQubits(nextQubits);
    syncWireSelection(nextQubits);
  }

  function nextGateId(): number {
    return gates.reduce((maxId, gate) => Math.max(maxId, gate.id), 0) + 1;
  }

  function addSelectedGate(wire = selectedWire) {
    const id = nextGateId();
    if (twoQubit) {
      if (qubits < 2 || control === target || control >= qubits || target >= qubits) return;
      commitCircuit([...gates, { id, kind: selectedGate, control, target }]);
      return;
    }
    commitCircuit([...gates, { id, kind: selectedGate, target: wire }]);
  }

  function removeGateById(gateId: number) {
    commitCircuit(
      gates.filter((gate) => gate.id !== gateId),
      qubits,
    );
  }

  function choosePreset(preset: "superposition" | "bell" | "ghz" | "phase" | "endian") {
    if (preset === "superposition") {
      commitCircuit([{ id: 1, kind: "H", target: 0 }], 1);
    } else if (preset === "bell") {
      commitCircuit(
        [
          { id: 1, kind: "H", target: 0 },
          { id: 2, kind: "CNOT", control: 0, target: 1 },
        ],
        2,
      );
    } else if (preset === "ghz") {
      commitCircuit(
        [
          { id: 1, kind: "H", target: 0 },
          { id: 2, kind: "CNOT", control: 0, target: 1 },
          { id: 3, kind: "CNOT", control: 1, target: 2 },
        ],
        3,
      );
    } else if (preset === "phase") {
      commitCircuit(
        [
          { id: 1, kind: "H", target: 0 },
          { id: 2, kind: "Z", target: 0 },
          { id: 3, kind: "H", target: 0 },
        ],
        1,
      );
    } else {
      commitCircuit([{ id: 1, kind: "X", target: 0 }], 2);
    }
  }

  function changeQubits(nextQubits: number) {
    if (nextQubits === qubits) return;
    const nextGates = gates.filter(
      (gate) => gate.target < nextQubits && (gate.control === undefined || gate.control < nextQubits),
    );
    commitCircuit(nextGates, nextQubits);
  }

  function handleControlChange(nextControl: number) {
    if (nextControl === target && qubits > 1) {
      setTarget(control);
    }
    setControl(nextControl);
  }

  function handleTargetChange(nextTarget: number) {
    if (nextTarget === control && qubits > 1) {
      setControl(target);
    }
    setTarget(nextTarget);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setGates(previous.gates);
    setQubits(previous.qubits);
    setHistory((items) => items.slice(0, -1));
    syncWireSelection(previous.qubits);
  }

  function reset() {
    if (gates.length === 0) return;
    commitCircuit([], qubits);
  }

  return (
    <section className="studio-view" aria-label="Interactive circuit studio">
      <div className="studio-heading-row">
        <div>
          <div className="eyebrow small-eyebrow">
            <span className="eyebrow-line" />
            INTERACTIVE SANDBOX
          </div>
          <h2>
            Build it. See it. <span>Understand it.</span>
          </h2>
          <p>
            Every gate is simulated here in your browser—no Python server or quantum account needed.
          </p>
        </div>
        <div className="local-badge">
          <span className="status-dot" />
          LOCAL SIMULATION
        </div>
      </div>

      <div className="preset-row">
        <span className="preset-label">START WITH</span>
        <button
          type="button"
          className="preset-button"
          onClick={() => choosePreset("superposition")}
        >
          <span className="preset-symbol">H</span>Superposition
        </button>
        <button type="button" className="preset-button" onClick={() => choosePreset("bell")}>
          <span className="preset-symbol">Φ</span>Bell state
        </button>
        <button type="button" className="preset-button" onClick={() => choosePreset("ghz")}>
          <span className="preset-symbol">GHZ</span>GHZ state
        </button>
        <button type="button" className="preset-button" onClick={() => choosePreset("phase")}>
          <span className="preset-symbol">HZH</span>Phase kick
        </button>
        <button type="button" className="preset-button" onClick={() => choosePreset("endian")}>
          <span className="preset-symbol">|01⟩</span>Endian X(q0)
        </button>
      </div>

      <div className="studio-grid">
        <div className="studio-panel circuit-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">01 / CIRCUIT</span>
              <h3>Your circuit</h3>
            </div>
            <div className="panel-actions">
              <button
                type="button"
                onClick={undo}
                className="icon-button"
                aria-label="Undo"
                title="Undo last change"
                disabled={history.length === 0}
              >
                <Undo2 size={15} />
              </button>
              <button
                type="button"
                onClick={reset}
                className="icon-button"
                aria-label="Reset circuit"
                title="Clear gates"
                disabled={gates.length === 0}
              >
                <RotateCcw size={15} />
              </button>
            </div>
          </div>

          <div className="qubit-picker">
            <span>QUBITS</span>
            <div className="segmented-control" role="group" aria-label="Number of qubits">
              {[1, 2, 3].map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={qubits === count}
                  onClick={() => changeQubits(count)}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <div className="wire-preview" aria-label="Circuit preview">
            <pre>{ascii}</pre>
            <div className="wire-footnote">
              Wire labels use q0{qubits > 1 ? ", q1" : ""}
              {qubits > 2 ? ", q2" : ""}. Qiskit prints bitstrings as <code>{endianLabel}</code>.
            </div>
          </div>

          {gates.length > 0 ? (
            <div className="gate-sequence" aria-label="Applied gates">
              <span className="gate-sequence-label">STEPS</span>
              {gates.map((gate) => (
                <button
                  key={gate.id}
                  type="button"
                  className="gate-chip"
                  onClick={() => removeGateById(gate.id)}
                  title={`Remove ${formatGateChip(gate)}`}
                  aria-label={`Remove ${formatGateChip(gate)}`}
                >
                  <span>{formatGateChip(gate)}</span>
                  <span className="gate-chip-remove">×</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="gate-sequence-empty">
              No gates placed yet — all wires start in |0⟩.
            </div>
          )}

          <div className="gate-picker">
            <div className="gate-picker-title">
              <span>ADD A GATE</span>
              <span className="gate-help">Select a gate, then place it on a wire.</span>
            </div>
            <div className="gate-grid">
              {gateChoices.map((kind) => (
                <button
                  type="button"
                  key={kind}
                  aria-pressed={selectedGate === kind}
                  className={`gate-choice${selectedGate === kind ? " is-selected" : ""}`}
                  onClick={() => setSelectedGate(kind)}
                >
                  {kind}
                </button>
              ))}
            </div>
            <p className="gate-description">{gateDescriptions[selectedGate]}</p>

            {twoQubit ? (
              qubits < 2 ? (
                <div className="two-qubit-notice">
                  <span>{selectedGate} connects two distinct wires.</span>
                  <button
                    type="button"
                    className="add-gate-button"
                    onClick={() => changeQubits(2)}
                  >
                    Switch to 2 qubits
                  </button>
                </div>
              ) : (
                <div className="two-qubit-controls">
                  <label>
                    {selectedGate === "SWAP" ? "WIRE A" : "CONTROL"}
                    <select
                      aria-label="Control qubit"
                      value={control}
                      onChange={(event) => handleControlChange(Number(event.currentTarget.value))}
                    >
                      {Array.from({ length: qubits }, (_, index) => (
                        <option key={index} value={index}>
                          q{index}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="control-arrow">{selectedGate === "SWAP" ? "↔" : "→"}</span>
                  <label>
                    {selectedGate === "SWAP" ? "WIRE B" : "TARGET"}
                    <select
                      aria-label="Target qubit"
                      value={target}
                      onChange={(event) => handleTargetChange(Number(event.currentTarget.value))}
                    >
                      {Array.from({ length: qubits }, (_, index) => (
                        <option key={index} value={index}>
                          q{index}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="add-gate-button"
                    onClick={() => addSelectedGate()}
                    disabled={control === target}
                  >
                    <Plus size={15} />
                    Add {selectedGate}
                  </button>
                </div>
              )
            ) : (
              <div className="wire-buttons">
                {Array.from({ length: qubits }, (_, wire) => (
                  <button
                    key={wire}
                    type="button"
                    className={`wire-add${selectedWire === wire ? " is-selected" : ""}`}
                    onClick={() => {
                      setSelectedWire(wire);
                      addSelectedGate(wire);
                    }}
                  >
                    <Plus size={14} /> Add to q{wire}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="studio-panel results-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">02 / LIVE RESULTS</span>
              <h3>What you’ll measure</h3>
            </div>
            <button
              type="button"
              className="run-button"
              onClick={() => setRunNumber((count) => count + 1)}
            >
              <Play size={14} fill="currentColor" />
              Run shots
            </button>
          </div>
          <div className="metric-row">
            <MiniMetric icon={Activity} label="DEPTH" value={String(simulation.depth)} />
            <MiniMetric icon={Zap} label="GATES" value={String(simulation.gateCount)} />
            <MiniMetric icon={Gauge} label="SHOTS" value={String(simulation.shots)} />
          </div>

          <div className="statevector-section">
            <div className="chart-title">
              <span>STATEVECTOR |ψ⟩</span>
              <span>Statevector.from_instruction</span>
            </div>
            <div className="statevector-ket" aria-label="Statevector">
              |ψ⟩ = {diracKet}
            </div>
          </div>

          <div className="shots-control">
            <div className="shots-label">
              <label htmlFor="shots-range">Sample size</label>
              <strong>
                {shots} <span>shots</span>
              </strong>
            </div>
            <input
              id="shots-range"
              aria-label="Shots"
              type="range"
              min={64}
              max={1024}
              step={64}
              value={shots}
              onChange={(event) => setShots(Number(event.currentTarget.value))}
            />
            <div className="range-ends">
              <span>64</span>
              <span>1,024</span>
            </div>
          </div>

          <div className="chart-section">
            <div className="chart-title">
              <span>AMPLITUDES & PROBABILITIES</span>
              <span>exact |α|²</span>
            </div>
            <div className="probability-list">
              {simulation.probabilities.map((outcome, index) => {
                const amplitude = simulation.stateVector[index] ?? { re: 0, im: 0 };
                return (
                  <div className="probability-row" key={outcome.bitstring}>
                    <code>|{outcome.bitstring}⟩</code>
                    <div className="probability-track">
                      <span style={{ width: `${Math.min(100, outcome.probability * 100)}%` }} />
                    </div>
                    <span className="amplitude-value" title={formatComplexAmplitude(amplitude)}>
                      {formatComplexAmplitude(amplitude)}
                    </span>
                    <span className="probability-value">
                      {formatPercentage(outcome.probability)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="chart-section counts-section">
            <div className="chart-title">
              <span>SIMULATED COUNTS</span>
              <span>{shots.toLocaleString()} draws</span>
            </div>
            <div className="counts-list">
              {simulation.probabilities.map(({ bitstring }) => {
                const count = simulation.counts[bitstring] ?? 0;
                const maxCount = Math.max(1, ...Object.values(simulation.counts));
                return (
                  <div className="count-row" key={bitstring}>
                    <code>|{bitstring}⟩</code>
                    <div className="count-track">
                      <span style={{ width: `${(count / maxCount) * 100}%` }} />
                    </div>
                    <span className="count-value">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="order-callout">
            <span className="order-icon">↔</span>
            <p>
              <strong>Little-endian reminder</strong> — read bitstrings as{" "}
              <code>{endianLabel}</code> (e.g. <code>|q1 q0⟩</code> for 2 qubits).{" "}
              <code>q0</code> is always the rightmost bit.
            </p>
          </div>
        </div>
      </div>

      <div className="generated-code-panel">
        <div className="panel-heading">
          <div>
            <span className="panel-kicker">03 / TAKE IT WITH YOU</span>
            <h3>Matching Qiskit 2.6.3 code</h3>
          </div>
          <div className="code-copy-button">
            <CopyButton value={script} label="Copy script" />
          </div>
        </div>
        <p>
          This script mirrors your exact circuit and shot count above, reading counts via{" "}
          <code className="inline-code">result[0].data["meas"].get_counts()</code>.
        </p>
        <CodeBlock code={script} />
      </div>
    </section>
  );
}

function CheatSheetView() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const categories = ["All", ...Array.from(new Set(migrationCards.map((card) => card.category)))];
  const filtered = migrationCards.filter((card) => {
    const matchesCategory = category === "All" || card.category === category;
    const matchesSearch = `${card.title} ${card.category} ${card.note} ${card.old} ${card.fix}`
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <section className="cheatsheet-view" aria-label="Qiskit migration cheat sheet">
      <div className="section-heading">
        <div>
          <div className="eyebrow small-eyebrow">
            <span className="eyebrow-line" />
            THE QUICK FIX
          </div>
          <h2>
            Why your tutorial <span>broke.</span>
          </h2>
          <p>
            Qiskit 0.x and 1.x blogs still rank in search results. Match the broken snippet and
            swap in the Qiskit 2.6.3 replacement.
          </p>
        </div>
        <div className="cheat-count">
          <strong>{filtered.length.toString().padStart(2, "0")}</strong>
          <span>FIXES</span>
        </div>
      </div>

      <div className="cheat-controls">
        <label className="search-box">
          <Search size={16} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="Search execute, Aer, BasicAer, get_counts, IBMQ…"
            aria-label="Search cheat sheet"
          />
        </label>
        <div className="filter-chips" role="group" aria-label="Filter cheat sheet">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              className={`filter-chip${category === item ? " is-selected" : ""}`}
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {filtered.length ? (
        <div className="cheat-card-grid">
          {filtered.map((card) => (
            <article className="cheat-card" key={card.title}>
              <div className="cheat-card-top">
                <span className="cheat-category">{card.category}</span>
                <span className="cheat-spark">↗</span>
              </div>
              <h3>{card.title}</h3>
              <div className="comparison-column broken-column">
                <div className="comparison-label">
                  <span className="broken-dot" />
                  OLD 0.x / 1.x TUTORIAL <span className="comparison-status">DEPRECATED</span>
                </div>
                <pre>
                  <code>{card.old}</code>
                </pre>
              </div>
              <div className="comparison-arrow">
                <span>↓</span>
                <span>FIXED IN QISKIT 2.6.3</span>
              </div>
              <div className="comparison-column fixed-column">
                <div className="comparison-label">
                  <span className="fixed-dot" />
                  QISKIT 2.6.3 PATTERN
                  <span className="comparison-copy">
                    <CopyButton value={card.fix} label="Copy fix" />
                  </span>
                </div>
                <pre>
                  <code>{card.fix}</code>
                </pre>
              </div>
              <p className="cheat-note">{renderInlineCode(card.note)}</p>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Search size={20} />
          <strong>No matching fixes</strong>
          <span>Try another keyword or reset the category filter.</span>
          <button
            type="button"
            className="preset-button"
            onClick={() => {
              setQuery("");
              setCategory("All");
            }}
          >
            Reset filters
          </button>
        </div>
      )}

      <div className="cheat-footnote">
        <span className="footnote-icon">
          <Lightbulb size={16} />
        </span>
        <p>
          Old snippets are shown strictly as <strong>broken 0.x/1.x examples</strong>. Always copy
          the green Qiskit 2.6.3 side for your coursework.
        </p>
      </div>
    </section>
  );
}

function QuizView() {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState<number[]>([]);
  const finished = questionIndex >= quizQuestions.length;
  const question = quizQuestions[questionIndex];

  function selectAnswer(optionIndex: number) {
    if (selected !== null || !question) return;
    setSelected(optionIndex);
    setAnswered((items) => [...items, optionIndex]);
    if (optionIndex === question.answer) setScore((points) => points + 1);
  }

  function advance() {
    setSelected(null);
    setQuestionIndex((index) => index + 1);
  }

  function restart() {
    setQuestionIndex(0);
    setSelected(null);
    setScore(0);
    setAnswered([]);
  }

  if (finished || !question) {
    return (
      <section className="quiz-view" aria-label="Qiskit quiz">
        <div className="quiz-finish">
          <div className="quiz-finish-icon">
            <CheckCircle2 size={30} />
          </div>
          <div className="eyebrow small-eyebrow">
            <span className="eyebrow-line" />
            QUIZ COMPLETE
          </div>
          <h2>
            {score} <span>/ {quizQuestions.length}</span>
          </h2>
          <p>
            {score === quizQuestions.length
              ? "Perfect 10/10 — you’re reading Qiskit 2.6.3 like a pro."
              : score >= 7
                ? "Strong instincts! Review any red dots and try for a clean 10/10."
                : "Good practice. Walk through the explanations and give it another spin."}
          </p>
          <button className="complete-button" type="button" onClick={restart}>
            <RotateCcw size={15} />
            Try again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="quiz-view" aria-label="Qiskit quiz">
      <div className="quiz-layout">
        <div className="quiz-intro">
          <div className="eyebrow small-eyebrow">
            <span className="eyebrow-line" />
            CHECK YOUR INSTINCTS
          </div>
          <h2>
            Spot the
            <br />
            <span>quantum bug.</span>
          </h2>
          <p>
            Ten interactive coding & output checks. Instant explanations. Master Qiskit 2.6.3
            without trial-and-error guesswork.
          </p>
          <div className="quiz-score-card">
            <span>YOUR SCORE</span>
            <strong>
              {score}
              <span> / {quizQuestions.length}</span>
            </strong>
            <div className="quiz-score-dots">
              {quizQuestions.map((item, index) => (
                <span
                  key={item.id}
                  className={
                    index < questionIndex
                      ? answered[index] === item.answer
                        ? "is-correct"
                        : "is-wrong"
                      : index === questionIndex
                        ? "is-current"
                        : ""
                  }
                />
              ))}
            </div>
          </div>
        </div>

        <article className="question-card">
          <div className="question-top">
            <span className="question-topic">
              {question.topic} · {question.kind}
            </span>
            <span className="question-number">
              {String(questionIndex + 1).padStart(2, "0")} <span>/ {quizQuestions.length}</span>
            </span>
          </div>
          <h3>{renderInlineCode(question.prompt)}</h3>
          <div className="quiz-code-block">
            <pre>
              <code>{question.code}</code>
            </pre>
          </div>
          <div className="answer-list" role="group" aria-label="Answer choices">
            {question.options.map((option, index) => {
              const isCorrect = index === question.answer;
              const isSelected = selected === index;
              const resultClass =
                selected === null
                  ? ""
                  : isCorrect
                    ? " is-correct"
                    : isSelected
                      ? " is-wrong"
                      : " is-muted";
              return (
                <button
                  key={option}
                  type="button"
                  className={`answer-option${resultClass}`}
                  aria-pressed={isSelected}
                  disabled={selected !== null}
                  onClick={() => selectAnswer(index)}
                >
                  <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                  <span className="answer-copy">{renderInlineCode(option)}</span>
                  {selected !== null && isCorrect ? (
                    <CheckCircle2 size={17} />
                  ) : selected !== null && isSelected ? (
                    <span className="wrong-mark">×</span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {selected !== null ? (
            <div
              className={`answer-feedback${selected === question.answer ? " is-correct" : " is-wrong"}`}
              role="status"
            >
              <span>{selected === question.answer ? "That’s it." : "Not quite."}</span>
              <p>{renderInlineCode(question.explanation)}</p>
              <button type="button" className="next-question-button" onClick={advance}>
                {questionIndex === quizQuestions.length - 1 ? "See your score" : "Next question"}
                <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div className="question-hint">
              <Lightbulb size={15} />
              Pick the answer that matches Qiskit 2.6.3 behavior.
            </div>
          )}
        </article>
      </div>
    </section>
  );
}

function AppFooter() {
  const [contributors, setContributors] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("mn-q2:contributors");
      if (saved !== null) setContributors(saved);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, []);

  function updateContributors(nextValue: string) {
    setContributors(nextValue);
    try {
      window.localStorage.setItem("mn-q2:contributors", nextValue);
    } catch {
      // Ignore storage errors.
    }
  }

  return (
    <footer className="app-footer">
      <div className="footer-brand">
        <span>PROJECT</span>
        <strong>MN Q2</strong>
      </div>
      <div className="footer-note">
        A quantum computing field guide <span>·</span> made for curious minds.
      </div>
      <label className="contributors-field">
        <span>CONTRIBUTORS</span>
        <input
          aria-label="Contributors"
          value={contributors}
          onChange={(event) => updateContributors(event.currentTarget.value)}
          placeholder="Add contributor names"
        />
      </label>
    </footer>
  );
}

export function CourseApp() {
  const [theme, setTheme] = useState<ThemeName>("dark");
  const [activeView, setActiveView] = useState<ViewName>("learn");
  const [activeModule, setActiveModule] = useState(1);
  const [completed, setCompleted] = useState<number[]>([]);
  const [studioLoad, setStudioLoad] = useState<ExternalStudioLoad | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark-theme", theme === "dark");
  }, [theme]);

  function toggleModuleComplete(moduleId: number) {
    const alreadyDone = completed.includes(moduleId);
    if (alreadyDone) {
      setCompleted((items) => items.filter((item) => item !== moduleId));
      return;
    }
    setCompleted((items) => [...items, moduleId]);
    if (moduleId < learningModules.length) {
      setActiveModule(moduleId + 1);
    }
  }

  function openPresetInStudio(preset: LessonStudioPreset) {
    setStudioLoad((previous) => ({
      nonce: (previous?.nonce ?? 0) + 1,
      qubits: preset.qubits,
      gates: preset.gates.map((gate) => ({ ...gate })),
    }));
    setActiveView("studio");
  }

  return (
    <div className={`app-shell ${theme === "light" ? "light-theme" : "dark-theme"}`}>
      <div className="page-frame">
        <BrandHeader
          theme={theme}
          onToggleTheme={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
        />
        <main>
          <CourseIntro completedCount={completed.length} />
          <ViewNavigation activeView={activeView} onChange={setActiveView} />
          <div className="view-content" key={activeView}>
            {activeView === "learn" ? (
              <LearningView
                activeModule={activeModule}
                onSelect={setActiveModule}
                completed={completed}
                onToggleComplete={toggleModuleComplete}
                onOpenInStudio={openPresetInStudio}
              />
            ) : null}
            {activeView === "studio" ? <CircuitStudio externalLoad={studioLoad} /> : null}
            {activeView === "cheatsheet" ? <CheatSheetView /> : null}
            {activeView === "quiz" ? <QuizView /> : null}
          </div>
        </main>
        <AppFooter />
      </div>
    </div>
  );
}
