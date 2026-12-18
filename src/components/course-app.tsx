import { useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Code2,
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
  Terminal,
  Undo2,
  Zap,
} from "lucide-react";

import { learningModules, migrationCards, quizQuestions } from "@/lib/learning-content";
import {
  circuitToAscii,
  circuitToQiskitCode,
  simulateCircuit,
  type CircuitGate,
  type GateKind,
} from "@/lib/quantum";

type ViewName = "learn" | "studio" | "cheatsheet" | "quiz";
type ThemeName = "dark" | "light";

const views: { id: ViewName; label: string; icon: typeof BookOpen }[] = [
  { id: "learn", label: "Learning path", icon: BookOpen },
  { id: "studio", label: "Circuit studio", icon: FlaskConical },
  { id: "cheatsheet", label: "Cheat sheet", icon: FileSearch },
  { id: "quiz", label: "Quizzes", icon: CircleHelp },
];

const gateChoices: GateKind[] = ["H", "X", "Y", "Z", "S", "T", "CNOT", "CZ", "SWAP"];
const gateDescriptions: Record<GateKind, string> = {
  H: "Hadamard · create an even superposition",
  X: "Pauli-X · flip |0⟩ and |1⟩",
  Y: "Pauli-Y · flip with a phase change",
  Z: "Pauli-Z · phase-flip |1⟩",
  S: "S · quarter-turn phase gate",
  T: "T · eighth-turn phase gate",
  CNOT: "Controlled-X · flip the target when control is 1",
  CZ: "Controlled-Z · add a phase when both are 1",
  SWAP: "SWAP · exchange two qubit states",
};

function initialBellCircuit(): CircuitGate[] {
  return [
    { id: 1, kind: "H", target: 0 },
    { id: 2, kind: "CNOT", control: 0, target: 1 },
  ];
}

function CopyButton({ value, label = "Copy code" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button className="copy-button" onClick={copy} type="button" aria-label={copied ? "Copied" : label}>
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

function CodeBlock({ code, label = "Python · Qiskit 2.6.3" }: { code: string; label?: string }) {
  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span className="code-language"><span className="language-dot" />{label}</span>
        <CopyButton value={code} />
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

function BrandHeader({ theme, onToggleTheme }: { theme: ThemeName; onToggleTheme: () => void }) {
  return (
    <header className="topbar">
      <a className="wordmark" href="#top" aria-label="Project MN Q2 home">
        <span>PROJECT</span><strong>MN Q2</strong>
      </a>
      <div className="topbar-meta"><span className="status-dot" />QISKIT FIELD NOTES <span className="meta-divider">/</span> SDK 2.6.3</div>
      <button className="theme-toggle" onClick={onToggleTheme} type="button" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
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
        <div className="eyebrow"><span className="eyebrow-line" />FIRST-YEAR CSE <span className="eyebrow-slash">/</span> QUANTUM COMPUTING</div>
        <h1>Make quantum<br /><span>click.</span></h1>
        <p className="intro-description">Small experiments. Real Qiskit. A clearer picture of what each qubit is doing.</p>
      </div>
      <div className="progress-card">
        <div className="progress-topline"><span>YOUR LEARNING PATH</span><span className="progress-fraction">{completedCount}<span> / 6</span></span></div>
        <div className="progress-track" role="progressbar" aria-label="Learning path progress" aria-valuenow={completedCount} aria-valuemin={0} aria-valuemax={6}><span style={{ width: `${progress}%` }} /></div>
        <div className="progress-caption"><span>{completedCount === 0 ? "A good place to begin." : `${completedCount} module${completedCount === 1 ? "" : "s"} in the bag.`}</span><span>6 modules <span className="progress-clock">· about 35 min</span></span></div>
      </div>
    </section>
  );
}

function ViewNavigation({ activeView, onChange }: { activeView: ViewName; onChange: (view: ViewName) => void }) {
  return (
    <nav className="view-navigation" aria-label="Course views">
      {views.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" className={`view-tab${activeView === id ? " is-active" : ""}`} onClick={() => onChange(id)} aria-current={activeView === id ? "page" : undefined}>
          <Icon size={16} strokeWidth={1.8} /><span>{label}</span>
        </button>
      ))}
      <div className="nav-spacer" />
      <span className="course-chip"><Sparkles size={13} /> HANDS-ON COURSE</span>
    </nav>
  );
}

function LearningView({
  activeModule,
  onSelect,
  completed,
  onComplete,
}: {
  activeModule: number;
  onSelect: (id: number) => void;
  completed: number[];
  onComplete: (id: number) => void;
}) {
  const module = learningModules[activeModule - 1] ?? learningModules[0];
  if (!module) return null;

  return (
    <section className="learning-layout" aria-label="Learning path modules">
      <aside className="module-rail">
        <div className="rail-heading"><span>THE COURSE</span><span className="rail-count">0{learningModules.length}</span></div>
        <div className="module-list">
          {learningModules.map((item) => {
            const isComplete = completed.includes(item.id);
            const isCurrent = item.id === activeModule;
            return (
              <button key={item.id} className={`module-item${isCurrent ? " is-current" : ""}${isComplete ? " is-complete" : ""}`} onClick={() => onSelect(item.id)} type="button" aria-current={isCurrent ? "step" : undefined}>
                <span className="module-marker">{isComplete ? <Check size={13} /> : <span>{String(item.id).padStart(2, "0")}</span>}</span>
                <span className="module-item-copy"><span className="module-item-title">{item.title}</span><span className="module-item-meta">{item.label} <span>·</span> {item.minutes}</span></span>
                {isCurrent ? <ChevronRight className="module-chevron" size={15} /> : null}
              </button>
            );
          })}
        </div>
        <div className="rail-note"><Lightbulb size={15} /><span>One idea at a time. Try the studio whenever you want to test it.</span></div>
      </aside>

      <article className="lesson-card">
        <div className="lesson-card-top"><span className="lesson-number">MODULE {String(module.id).padStart(2, "0")}</span><span className="lesson-time"><span className="time-dot" />{module.minutes}</span></div>
        <h2>{module.title}</h2>
        <p className="lesson-intuition">{module.intuition}</p>
        <div className="concept-note"><span className="concept-icon"><Sparkles size={16} /></span><span>{module.takeaway}</span></div>
        <CodeBlock code={module.code} />
        <div className="trap-callout"><div className="trap-icon"><Zap size={16} /></div><div><span className="trap-label">COMMON BEGINNER TRAP</span><p>{module.trap}</p></div></div>
        {module.link ? <a className="reference-link" href={module.link} target="_blank" rel="noreferrer">IBM Quantum hardware setup <ExternalLink size={14} /></a> : null}
        <div className="lesson-footer">
          <button type="button" className="text-button" onClick={() => onSelect(Math.max(1, activeModule - 1))} disabled={activeModule === 1}><ChevronLeft size={16} /> Previous</button>
          <button type="button" className={`complete-button${completed.includes(module.id) ? " is-done" : ""}`} onClick={() => onComplete(module.id)}>
            {completed.includes(module.id) ? <><CheckCircle2 size={16} /> Completed</> : <>Mark complete <Check size={15} /></>}
          </button>
          <button type="button" className="text-button next-button" onClick={() => onSelect(Math.min(learningModules.length, activeModule + 1))} disabled={activeModule === learningModules.length}>Next <ChevronRight size={16} /></button>
        </div>
      </article>
    </section>
  );
}

function MiniMetric({ icon: Icon, label, value }: { icon: typeof Activity; label: string; value: string }) {
  return <div className="mini-metric"><span className="mini-metric-icon"><Icon size={15} /></span><span className="mini-metric-label">{label}</span><strong>{value}</strong></div>;
}

function CircuitStudio() {
  const [qubits, setQubits] = useState(2);
  const [gates, setGates] = useState<CircuitGate[]>(initialBellCircuit);
  const [history, setHistory] = useState<CircuitGate[][]>([]);
  const [shots, setShots] = useState(512);
  const [runNumber, setRunNumber] = useState(0);
  const [selectedGate, setSelectedGate] = useState<GateKind>("H");
  const [control, setControl] = useState(0);
  const [target, setTarget] = useState(1);
  const [selectedWire, setSelectedWire] = useState(0);
  const [copied, setCopied] = useState(false);
  const simulation = useMemo(() => simulateCircuit(qubits, gates, shots, runNumber), [qubits, gates, shots, runNumber]);
  const script = useMemo(() => circuitToQiskitCode(qubits, gates, shots), [qubits, gates, shots]);
  const ascii = useMemo(() => circuitToAscii(qubits, gates), [qubits, gates]);
  const twoQubit = selectedGate === "CNOT" || selectedGate === "CZ" || selectedGate === "SWAP";

  function commitCircuit(nextGates: CircuitGate[], nextQubits = qubits) {
    setHistory((previous) => [...previous.slice(-19), gates]);
    setGates(nextGates);
    setQubits(nextQubits);
    setSelectedWire(Math.min(selectedWire, nextQubits - 1));
    setControl(Math.min(control, nextQubits - 1));
    setTarget(Math.min(target, nextQubits - 1));
  }

  function addSelectedGate(wire = selectedWire) {
    if (twoQubit) {
      if (control === target || control >= qubits || target >= qubits) return;
      commitCircuit([...gates, { id: Date.now(), kind: selectedGate, control, target }]);
      return;
    }
    commitCircuit([...gates, { id: Date.now(), kind: selectedGate, target: wire }]);
  }

  function choosePreset(preset: "superposition" | "bell" | "ghz") {
    const nextQubits = preset === "superposition" ? 1 : preset === "bell" ? 2 : 3;
    const nextGates: CircuitGate[] = preset === "superposition"
      ? [{ id: Date.now(), kind: "H", target: 0 }]
      : preset === "bell"
        ? [{ id: Date.now(), kind: "H", target: 0 }, { id: Date.now() + 1, kind: "CNOT", control: 0, target: 1 }]
        : [
            { id: Date.now(), kind: "H", target: 0 },
            { id: Date.now() + 1, kind: "CNOT", control: 0, target: 1 },
            { id: Date.now() + 2, kind: "CNOT", control: 1, target: 2 },
          ];
    commitCircuit(nextGates, nextQubits);
    setSelectedGate("H");
  }

  function changeQubits(nextQubits: number) {
    const nextGates = gates.filter((gate) => gate.target < nextQubits && (gate.control === undefined || gate.control < nextQubits));
    commitCircuit(nextGates, nextQubits);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setGates(previous);
    setHistory((items) => items.slice(0, -1));
    setQubits(Math.max(qubits, ...previous.map((gate) => Math.max(gate.target, gate.control ?? 0) + 1)));
  }

  function reset() {
    commitCircuit([], qubits);
  }

  async function copyScript() {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="studio-view" aria-label="Interactive circuit studio">
      <div className="studio-heading-row"><div><div className="eyebrow small-eyebrow"><span className="eyebrow-line" />INTERACTIVE SANDBOX</div><h2>Build it. See it. <span>Understand it.</span></h2><p>Every gate is simulated here in your browser—no Python server or quantum account needed.</p></div><div className="local-badge"><span className="status-dot" />LOCAL SIMULATION</div></div>

      <div className="preset-row"><span className="preset-label">START WITH</span>
        <button type="button" className="preset-button" onClick={() => choosePreset("superposition")}><span className="preset-symbol">H</span>Superposition</button>
        <button type="button" className="preset-button" onClick={() => choosePreset("bell")}><span className="preset-symbol">Φ</span>Bell state</button>
        <button type="button" className="preset-button" onClick={() => choosePreset("ghz")}><span className="preset-symbol">GHZ</span>GHZ state</button>
      </div>

      <div className="studio-grid">
        <div className="studio-panel circuit-panel">
          <div className="panel-heading"><div><span className="panel-kicker">01 / CIRCUIT</span><h3>Your circuit</h3></div><div className="panel-actions"><button type="button" onClick={undo} className="icon-button" aria-label="Undo" disabled={history.length === 0}><Undo2 size={15} /></button><button type="button" onClick={reset} className="icon-button" aria-label="Reset circuit"><RotateCcw size={15} /></button></div></div>
          <div className="qubit-picker"><span>QUBITS</span><div className="segmented-control" role="group" aria-label="Number of qubits">{[1, 2, 3].map((count) => <button key={count} type="button" aria-pressed={qubits === count} onClick={() => changeQubits(count)}>{count}</button>)}</div></div>
          <div className="wire-preview" aria-label="Circuit preview"><pre>{ascii}</pre><div className="wire-footnote">Wire labels use q0, q1, q2. Qiskit prints bitstrings as <code>|q1 q0⟩</code>.</div></div>
          <div className="gate-picker"><div className="gate-picker-title"><span>ADD A GATE</span><span className="gate-help">Select a gate, then place it on a wire.</span></div><div className="gate-grid">{gateChoices.map((kind) => <button type="button" key={kind} aria-pressed={selectedGate === kind} className={`gate-choice${selectedGate === kind ? " is-selected" : ""}`} onClick={() => setSelectedGate(kind)}>{kind}</button>)}</div>
            <p className="gate-description">{gateDescriptions[selectedGate]}</p>
            {twoQubit ? <div className="two-qubit-controls"><label>CONTROL<select aria-label="Control qubit" value={control} onChange={(event) => setControl(Number(event.currentTarget.value))}>{Array.from({ length: qubits }, (_, index) => <option key={index} value={index}>q{index}</option>)}</select></label><span className="control-arrow">→</span><label>TARGET<select aria-label="Target qubit" value={target} onChange={(event) => setTarget(Number(event.currentTarget.value))}>{Array.from({ length: qubits }, (_, index) => <option key={index} value={index}>q{index}</option>)}</select></label><button type="button" className="add-gate-button" onClick={() => addSelectedGate()} disabled={control === target}><Plus size={15} />Add {selectedGate}</button></div> : <div className="wire-buttons">{Array.from({ length: qubits }, (_, wire) => <button key={wire} type="button" className={`wire-add${selectedWire === wire ? " is-selected" : ""}`} onClick={() => { setSelectedWire(wire); addSelectedGate(wire); }}><Plus size={14} /> Add to q{wire}</button>)}</div>}
          </div>
        </div>

        <div className="studio-panel results-panel">
          <div className="panel-heading"><div><span className="panel-kicker">02 / LIVE RESULTS</span><h3>What you’ll measure</h3></div><button type="button" className="run-button" onClick={() => setRunNumber((count) => count + 1)}><Play size={14} fill="currentColor" />Run</button></div>
          <div className="metric-row"><MiniMetric icon={Activity} label="DEPTH" value={String(simulation.depth)} /><MiniMetric icon={Zap} label="GATES" value={String(simulation.gateCount)} /><MiniMetric icon={Gauge} label="SHOTS" value={String(simulation.shots)} /></div>
          <div className="shots-control"><div className="shots-label"><label htmlFor="shots-range">Sample size</label><strong>{shots} <span>shots</span></strong></div><input id="shots-range" aria-label="Shots" type="range" min={64} max={1024} step={64} value={shots} onChange={(event) => setShots(Number(event.currentTarget.value))} /><div className="range-ends"><span>64</span><span>1,024</span></div></div>
          <div className="chart-section"><div className="chart-title"><span>PROBABILITY AMPLITUDES</span><span>exact</span></div><div className="probability-list">{simulation.probabilities.map((outcome) => <div className="probability-row" key={outcome.bitstring}><code>|{outcome.bitstring}⟩</code><div className="probability-track"><span style={{ width: `${Math.min(100, outcome.probability * 100)}%` }} /></div><span className="probability-value">{(outcome.probability * 100).toFixed(0)}%</span></div>)}</div></div>
          <div className="chart-section counts-section"><div className="chart-title"><span>SIMULATED COUNTS</span><span>{shots.toLocaleString()} draws</span></div><div className="counts-list">{simulation.probabilities.map(({ bitstring }) => { const count = simulation.counts[bitstring] ?? 0; const maxCount = Math.max(1, ...Object.values(simulation.counts)); return <div className="count-row" key={bitstring}><code>|{bitstring}⟩</code><div className="count-track"><span style={{ width: `${(count / maxCount) * 100}%` }} /></div><span className="count-value">{count}</span></div>; })}</div></div>
          <div className="order-callout"><span className="order-icon">↔</span><p><strong>Little-endian reminder</strong> — read bitstrings as <code>|q1 q0⟩</code>. q0 is the rightmost bit.</p></div>
        </div>
      </div>

      <div className="generated-code-panel"><div className="panel-heading"><div><span className="panel-kicker">03 / TAKE IT WITH YOU</span><h3>Matching Qiskit code</h3></div><button type="button" className="copy-button code-copy-button" onClick={copyScript}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy script"}</button></div><p>This script mirrors the circuit and shot count above. It runs locally with the Qiskit 2.6.3 SDK.</p><CodeBlock code={script} /></div>
    </section>
  );
}

function CheatSheetView() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const categories = ["All", ...Array.from(new Set(migrationCards.map((card) => card.category)))];
  const filtered = migrationCards.filter((card) => {
    const matchesCategory = category === "All" || card.category === category;
    const matchesSearch = `${card.title} ${card.note} ${card.old} ${card.fix}`.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <section className="cheatsheet-view" aria-label="Qiskit migration cheat sheet">
      <div className="section-heading"><div><div className="eyebrow small-eyebrow"><span className="eyebrow-line" />THE QUICK FIX</div><h2>Why your tutorial <span>broke.</span></h2><p>Older examples drift. Find the pattern, then swap in the current one.</p></div><div className="cheat-count"><strong>{filtered.length.toString().padStart(2, "0")}</strong><span>FIXES</span></div></div>
      <div className="cheat-controls"><label className="search-box"><Search size={16} /><input type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Search a function, error, or topic…" aria-label="Search cheat sheet" /></label><div className="filter-chips" role="group" aria-label="Filter cheat sheet">{categories.map((item) => <button key={item} type="button" className={`filter-chip${category === item ? " is-selected" : ""}`} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div></div>
      {filtered.length ? <div className="cheat-card-grid">{filtered.map((card) => <article className="cheat-card" key={card.title}><div className="cheat-card-top"><span className="cheat-category">{card.category}</span><span className="cheat-spark">↗</span></div><h3>{card.title}</h3><div className="comparison-column broken-column"><div className="comparison-label"><span className="broken-dot" />OLD TUTORIAL <span className="comparison-status">OUTDATED</span></div><pre><code>{card.old}</code></pre></div><div className="comparison-arrow"><span>↓</span><span>IN QISKIT 2.6</span></div><div className="comparison-column fixed-column"><div className="comparison-label"><span className="fixed-dot" />CURRENT PATTERN</div><pre><code>{card.fix}</code></pre></div><p className="cheat-note">{card.note}</p></article>)}</div> : <div className="empty-state"><Search size={20} /><strong>No matching fixes</strong><span>Try another phrase or choose “All”.</span></div>}
      <div className="cheat-footnote"><span className="footnote-icon"><Lightbulb size={16} /></span><p>Old snippets are shown only as <strong>broken examples</strong>. Copy the current-pattern side for new work.</p></div>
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
    return <section className="quiz-view" aria-label="Qiskit quiz"><div className="quiz-finish"><div className="quiz-finish-icon"><CheckCircle2 size={30} /></div><div className="eyebrow small-eyebrow"><span className="eyebrow-line" />QUIZ COMPLETE</div><h2>{score} <span>/ {quizQuestions.length}</span></h2><p>{score === quizQuestions.length ? "Beautifully done. You’re reading Qiskit like a pro." : "Good work. Every wrong turn is a useful thing to notice."}</p><button className="complete-button" type="button" onClick={restart}><RotateCcw size={15} />Try again</button></div></section>;
  }

  return (
    <section className="quiz-view" aria-label="Qiskit quiz">
      <div className="quiz-layout"><div className="quiz-intro"><div className="eyebrow small-eyebrow"><span className="eyebrow-line" />CHECK YOUR INSTINCTS</div><h2>Spot the<br /><span>quantum bug.</span></h2><p>Ten small questions. Instant feedback. Learn the shape of the new API.</p><div className="quiz-score-card"><span>YOUR SCORE</span><strong>{score}<span> / {quizQuestions.length}</span></strong><div className="quiz-score-dots">{quizQuestions.map((item, index) => <span key={item.topic} className={index < questionIndex ? (answered[index] === item.answer ? "is-correct" : "is-wrong") : index === questionIndex ? "is-current" : ""} />)}</div></div></div>
        <article className="question-card"><div className="question-top"><span className="question-topic">{question.topic}</span><span className="question-number">{String(questionIndex + 1).padStart(2, "0")} <span>/ 10</span></span></div><h3>{question.prompt}</h3><div className="answer-list" role="group" aria-label="Answer choices">{question.options.map((option, index) => { const isCorrect = index === question.answer; const isSelected = selected === index; const resultClass = selected === null ? "" : isCorrect ? " is-correct" : isSelected ? " is-wrong" : " is-muted"; return <button key={option} type="button" className={`answer-option${resultClass}`} aria-pressed={isSelected} onClick={() => selectAnswer(index)}><span className="answer-letter">{String.fromCharCode(65 + index)}</span><span className="answer-copy">{option}</span>{selected !== null && isCorrect ? <CheckCircle2 size={17} /> : selected !== null && isSelected ? <span className="wrong-mark">×</span> : null}</button>; })}</div>
          {selected !== null ? <div className={`answer-feedback${selected === question.answer ? " is-correct" : " is-wrong"}`} role="status"><span>{selected === question.answer ? "That’s it." : "Not quite."}</span><p>{question.explanation}</p><button type="button" className="next-question-button" onClick={advance}>{questionIndex === quizQuestions.length - 1 ? "See your score" : "Next question"}<ArrowRight size={15} /></button></div> : <div className="question-hint"><Lightbulb size={15} />Pick the answer that follows Qiskit’s current 2.x behavior.</div>}
        </article>
      </div>
    </section>
  );
}

function AppFooter() {
  const [contributors, setContributors] = useState("Add contributors");
  return (
    <footer className="app-footer"><div className="footer-brand"><span>PROJECT</span><strong>MN Q2</strong></div><div className="footer-note">A quantum computing field guide <span>·</span> made for curious minds.</div><label className="contributors-field"><span>CONTRIBUTORS</span><input aria-label="Contributors" value={contributors} onChange={(event) => setContributors(event.currentTarget.value)} placeholder="Add contributor names" /></label></footer>
  );
}

export function CourseApp() {
  const [theme, setTheme] = useState<ThemeName>("dark");
  const [activeView, setActiveView] = useState<ViewName>("learn");
  const [activeModule, setActiveModule] = useState(1);
  const [completed, setCompleted] = useState<number[]>([]);

  function markComplete(moduleId: number) {
    setCompleted((items) => items.includes(moduleId) ? items : [...items, moduleId]);
    setActiveModule((moduleId) => Math.min(learningModules.length, moduleId + 1));
  }

  return (
    <div className={`app-shell ${theme === "light" ? "light-theme" : "dark-theme"}`}>
      <div className="page-frame">
        <BrandHeader theme={theme} onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")} />
        <main>
          <CourseIntro completedCount={completed.length} />
          <ViewNavigation activeView={activeView} onChange={setActiveView} />
          <div className="view-content" key={activeView}>
            {activeView === "learn" ? <LearningView activeModule={activeModule} onSelect={setActiveModule} completed={completed} onComplete={markComplete} /> : null}
            {activeView === "studio" ? <CircuitStudio /> : null}
            {activeView === "cheatsheet" ? <CheatSheetView /> : null}
            {activeView === "quiz" ? <QuizView /> : null}
          </div>
        </main>
        <AppFooter />
      </div>
    </div>
  );
}