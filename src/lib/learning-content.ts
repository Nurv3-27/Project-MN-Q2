import type { CircuitGate } from "@/lib/quantum";

export interface LessonStudioPreset {
  label: string;
  qubits: number;
  gates: CircuitGate[];
}

export interface LearningModule {
  id: number;
  title: string;
  label: string;
  minutes: string;
  intuition: string;
  codeLabel?: string;
  code: string;
  trap: string;
  takeaway: string;
  link?: string;
  studioPreset?: LessonStudioPreset;
}

export interface MigrationCard {
  title: string;
  category: string;
  old: string;
  fix: string;
  note: string;
}

export interface QuizQuestion {
  id: number;
  kind: "Output" | "Spot the bug";
  topic: string;
  prompt: string;
  code: string;
  options: string[];
  answer: number;
  explanation: string;
}

export const learningModules: LearningModule[] = [
  {
    id: 1,
    title: "Set up your quantum workspace",
    label: "Install",
    minutes: "4 min",
    intuition:
      "A dedicated Python virtual environment isolates Qiskit 2.6.3 from global packages so every notebook and script runs against the exact same SDK.",
    codeLabel: "Shell · Python venv",
    code: [
      "python -m venv .venv",
      "# macOS / Linux:",
      "source .venv/bin/activate",
      "# Windows (PowerShell): .\\.venv\\Scripts\\Activate.ps1",
      "",
      'python -m pip install "qiskit==2.6.3"',
      'python -c "import qiskit; print(qiskit.__version__)"',
    ].join("\n"),
    trap: "Installing into a different Python than the one running your editor or Jupyter kernel. Always activate `.venv` first and invoke `python -m pip`.",
    takeaway: "Pin `qiskit==2.6.3` while learning so every primitive and transpiler import matches modern docs.",
  },
  {
    id: 2,
    title: "Build a QuantumCircuit & draw it",
    label: "Circuits",
    minutes: "5 min",
    intuition:
      "A `QuantumCircuit` is an ordered recipe of quantum wires and gates. Use `qc.draw()` to verify wire connections before running a simulation.",
    code: [
      "from qiskit import QuantumCircuit",
      "",
      "qc = QuantumCircuit(2)",
      "qc.h(0)",
      "qc.cx(0, 1)",
      "print(qc.draw())",
    ].join("\n"),
    trap: "Applying gates builds the circuit blueprint—it does not sample outcomes yet. Add `qc.measure_all()` when you want measured bitstrings.",
    takeaway: "Qiskit indexes qubits from `0`, and `qc.cx(control, target)` places control first and target second.",
    studioPreset: {
      label: "Open Bell circuit in Studio",
      qubits: 2,
      gates: [
        { id: 1, kind: "H", target: 0 },
        { id: 2, kind: "CNOT", control: 0, target: 1 },
      ],
    },
  },
  {
    id: 3,
    title: "Read statevectors & little-endian order",
    label: "Statevectors",
    minutes: "6 min",
    intuition:
      "`Statevector.from_instruction(qc)` computes exact complex amplitudes without collapsing the state. Qiskit writes basis bitstrings in little-endian order (`|q1 q0⟩`), placing `q0` on the right.",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.quantum_info import Statevector",
      "",
      "qc = QuantumCircuit(2)",
      "qc.x(0)",
      "state = Statevector.from_instruction(qc)",
      "print(state)",
      "print(state.probabilities_dict())  # {'01': 1.0} -> |q1 q0⟩",
    ].join("\n"),
    trap: "For two qubits starting in `|00⟩`, applying `qc.x(0)` produces `|01⟩`, not `|10⟩`. In `|q1 q0⟩`, qubit 0 is always the rightmost bit.",
    takeaway: "Read multi-qubit kets as `|q2 q1 q0⟩`: highest qubit index on the left, `q0` on the right.",
    studioPreset: {
      label: "Test |q1 q0⟩ bit order in Studio",
      qubits: 2,
      gates: [{ id: 1, kind: "X", target: 0 }],
    },
  },
  {
    id: 4,
    title: "Use V2 primitives: Sampler & Estimator",
    label: "Primitives",
    minutes: "7 min",
    intuition:
      "`StatevectorSampler` draws shot-by-shot bitstrings from measured circuits, while `StatevectorEstimator` evaluates expectation values `⟨ψ|O|ψ⟩` of observables.",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.primitives import StatevectorEstimator, StatevectorSampler",
      "from qiskit.quantum_info import SparsePauliOp",
      "",
      "qc = QuantumCircuit(1)",
      "qc.h(0)",
      'ev = StatevectorEstimator().run([(qc, SparsePauliOp("Z"))]).result()[0].data.evs',
      "print(\"⟨Z⟩ =\", ev)",
      "",
      "measured = qc.copy()",
      "measured.measure_all()",
      "result = StatevectorSampler().run([measured], shots=512).result()",
      'counts = result[0].data["meas"].get_counts()',
      "print(counts)",
    ].join("\n"),
    trap: "`StatevectorSampler` requires classical measurements (`measure_all()`), whereas `StatevectorEstimator` circuits must not contain measurements. V2 counts live at `result[0].data[\"meas\"].get_counts()`.",
    takeaway: "Keep an unmeasured circuit for `StatevectorEstimator` and copy/measure it for `StatevectorSampler`.",
    studioPreset: {
      label: "Sample H(q0) in Studio",
      qubits: 1,
      gates: [{ id: 1, kind: "H", target: 0 }],
    },
  },
  {
    id: 5,
    title: "Transpile with a preset pass manager",
    label: "Transpilation",
    minutes: "5 min",
    intuition:
      "`generate_preset_pass_manager` rewrites abstract gates into a target device's Instruction Set Architecture (ISA) and optimizes sequential circuit depth.",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.transpiler import generate_preset_pass_manager",
      "",
      "qc = QuantumCircuit(2)",
      "qc.h(0)",
      "qc.cx(0, 1)",
      "",
      "pm = generate_preset_pass_manager(",
      "    optimization_level=2,",
      '    basis_gates=["rz", "sx", "x", "ecr"],',
      ")",
      "isa_circuit = pm.run(qc)",
      'print("Abstract depth:", qc.depth(), "-> ISA depth:", isa_circuit.depth())',
    ].join("\n"),
    trap: "Gate count (`qc.size()`) and circuit depth (`qc.depth()`) are different: independent single-qubit gates on separate wires run in parallel in a single layer.",
    takeaway: "Use `generate_preset_pass_manager` to map and optimize circuits for a target gate set or backend.",
  },
  {
    id: 6,
    title: "Run on hardware with IBM Quantum Open Plan",
    label: "Open Plan",
    minutes: "8 min",
    intuition:
      "IBM Quantum's free Open Plan gives students real QPU time via `qiskit-ibm-runtime`. Select a backend, transpile to an ISA circuit, and run `SamplerV2` in job mode.",
    code: [
      "# pip install qiskit==2.6.3 qiskit-ibm-runtime",
      "from qiskit import QuantumCircuit",
      "from qiskit.transpiler import generate_preset_pass_manager",
      "from qiskit_ibm_runtime import QiskitRuntimeService, SamplerV2",
      "",
      'service = QiskitRuntimeService(plans_preference=["open"])',
      "backend = service.least_busy(operational=True, simulator=False)",
      "",
      "qc = QuantumCircuit(2)",
      "qc.h(0)",
      "qc.cx(0, 1)",
      "qc.measure_all()",
      "",
      "pm = generate_preset_pass_manager(backend=backend, optimization_level=1)",
      "isa_circuit = pm.run(qc)",
      "",
      "result = SamplerV2(mode=backend).run([isa_circuit], shots=512).result()",
      'counts = result[0].data["meas"].get_counts()',
      "print(backend.name, counts)",
    ].join("\n"),
    trap: "Two hardware pitfalls: (1) V2 hardware primitives reject untranspiled circuits—always run `pm.run(qc)` first, and (2) the Open Plan runs in job mode (`SamplerV2(mode=backend)`), not `Session`. This browser studio simulates locally and never asks for an API key.",
    takeaway: "Save your IBM Quantum token once with `QiskitRuntimeService.save_account(...)`, transpile to ISA, and read counts via `result[0].data[\"meas\"].get_counts()`.",
    link: "https://quantum.cloud.ibm.com/docs/en/guides/hello-world",
  },
];

export const migrationCards: MigrationCard[] = [
  {
    title: "Running a circuit with execute()",
    category: "Execution",
    old: [
      "from qiskit import execute",
      "job = execute(qc, backend, shots=512)",
      "result = job.result()",
    ].join("\n"),
    fix: [
      "from qiskit.primitives import StatevectorSampler",
      "qc.measure_all()",
      "result = StatevectorSampler().run([qc], shots=512).result()",
      'counts = result[0].data["meas"].get_counts()',
    ].join("\n"),
    note: "`execute()` was removed in Qiskit 1.0+. Pass a list of PUBs (`[qc]`) to `StatevectorSampler().run(...)` instead.",
  },
  {
    title: "Importing Aer or BasicAer backends",
    category: "Backends",
    old: [
      "from qiskit import Aer, BasicAer",
      'backend = Aer.get_backend("qasm_simulator")',
    ].join("\n"),
    fix: [
      "from qiskit.primitives import StatevectorSampler",
      "sampler = StatevectorSampler()",
    ].join("\n"),
    note: "`from qiskit import Aer` and `BasicAer` no longer exist in core Qiskit. `StatevectorSampler` is built right into `qiskit.primitives`.",
  },
  {
    title: "Calling result.get_counts()",
    category: "Results",
    old: "counts = result.get_counts()",
    fix: 'counts = result[0].data["meas"].get_counts()',
    note: "V2 results index each PUB (`result[0]`), then expose classical registers under `.data`. `qc.measure_all()` creates the `\"meas\"` register.",
  },
  {
    title: "Using V1 Sampler or Estimator classes",
    category: "Primitives",
    old: [
      "from qiskit.primitives import Sampler, Estimator",
      "job = Sampler().run(qc)",
    ].join("\n"),
    fix: [
      "from qiskit.primitives import StatevectorSampler, StatevectorEstimator",
      "result = StatevectorSampler().run([qc], shots=512).result()",
    ].join("\n"),
    note: "Use the V2 reference primitives `StatevectorSampler` and `StatevectorEstimator` for local exact and shot-sampled workflows.",
  },
  {
    title: "Forgetting measurement before sampling",
    category: "Measurements",
    old: [
      "qc = QuantumCircuit(1)",
      "qc.h(0)",
      "result = StatevectorSampler().run([qc]).result()",
    ].join("\n"),
    fix: [
      "qc = QuantumCircuit(1)",
      "qc.h(0)",
      "qc.measure_all()",
      "result = StatevectorSampler().run([qc], shots=512).result()",
    ].join("\n"),
    note: "`StatevectorSampler` only records classical bits. Without `qc.measure_all()`, there is no `\"meas\"` register to read counts from.",
  },
  {
    title: "Reading q0 as the leftmost bit",
    category: "Bit order",
    old: [
      "qc = QuantumCircuit(2)",
      "qc.x(0)",
      "# mistaken big-endian reading: |10⟩",
    ].join("\n"),
    fix: [
      "qc = QuantumCircuit(2)",
      "qc.x(0)",
      "# Qiskit little-endian |q1 q0⟩: |01⟩",
    ].join("\n"),
    note: "Qiskit orders kets and count keys as `|q_{n-1} ... q1 q0⟩`. Qubit `0` is always the rightmost bit.",
  },
  {
    title: "Inspecting statevectors via BasicAer",
    category: "Statevectors",
    old: [
      'backend = BasicAer.get_backend("statevector_simulator")',
      "state = execute(qc, backend).result().get_statevector()",
    ].join("\n"),
    fix: [
      "from qiskit.quantum_info import Statevector",
      "state = Statevector.from_instruction(qc)",
      "probs = state.probabilities_dict()",
    ].join("\n"),
    note: "`Statevector.from_instruction(qc)` computes exact amplitudes directly from any unmeasured `QuantumCircuit`.",
  },
  {
    title: "Transpiling & running with legacy IBMQ",
    category: "Hardware",
    old: [
      "from qiskit import IBMQ, transpile",
      "IBMQ.load_account()",
      "compiled = transpile(qc, backend)",
    ].join("\n"),
    fix: [
      "from qiskit.transpiler import generate_preset_pass_manager",
      "from qiskit_ibm_runtime import QiskitRuntimeService, SamplerV2",
      "pm = generate_preset_pass_manager(backend=backend, optimization_level=1)",
      "result = SamplerV2(mode=backend).run([pm.run(qc)], shots=512).result()",
    ].join("\n"),
    note: "`IBMQ` is retired. Connect via `QiskitRuntimeService`, compile an ISA circuit with `generate_preset_pass_manager`, and submit with `SamplerV2`.",
  },
];

export const quizQuestions: QuizQuestion[] = [
  {
    id: 1,
    kind: "Output",
    topic: "Little-endian order",
    prompt: "Two qubits start in `|00⟩`. After `qc.x(0)`, which bitstring key has probability `1.0`?",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.quantum_info import Statevector",
      "",
      "qc = QuantumCircuit(2)",
      "qc.x(0)",
      "print(Statevector.from_instruction(qc).probabilities_dict())",
    ].join("\n"),
    options: ["'10'", "'01'", "'11'", "'00'"],
    answer: 1,
    explanation: "Qiskit orders two-qubit bitstrings as `|q1 q0⟩`, so flipping `q0` from `0` to `1` produces `'01'`.",
  },
  {
    id: 2,
    kind: "Output",
    topic: "Bell entanglement",
    prompt: "Which outcomes can appear in `counts` when sampling this Bell-state circuit?",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.primitives import StatevectorSampler",
      "",
      "qc = QuantumCircuit(2)",
      "qc.h(0)",
      "qc.cx(0, 1)",
      "qc.measure_all()",
      'counts = StatevectorSampler().run([qc], shots=512).result()[0].data["meas"].get_counts()',
    ].join("\n"),
    options: [
      "Only '00' and '11' (roughly 50% each)",
      "Only '01' and '10' (roughly 50% each)",
      "Only '00' on every shot",
      "All four 2-bit strings equally",
    ],
    answer: 0,
    explanation: "`H` on `q0` followed by `CNOT` (`q0 → q1`) prepares `(|00⟩ + |11⟩) / √2`, so measurements yield `'00'` and `'11'` with equal 50% probability.",
  },
  {
    id: 3,
    kind: "Spot the bug",
    topic: "V2 counts API",
    prompt: "Which expression replaces `# ???` to read counts from the default `meas` register in Qiskit 2.6.3?",
    code: [
      "qc = QuantumCircuit(2)",
      "qc.h(0)",
      "qc.measure_all()",
      "result = StatevectorSampler().run([qc], shots=256).result()",
      "counts = ...  # ???",
    ].join("\n"),
    options: [
      "result.get_counts()",
      'result[0].data["meas"].get_counts()',
      "result.counts()",
      'result[0].get_counts("meas")',
    ],
    answer: 1,
    explanation: "V2 Sampler results are indexed by PUB (`result[0]`), and each classical register (`\"meas\"` from `measure_all()`) exposes `.get_counts()`.",
  },
  {
    id: 4,
    kind: "Spot the bug",
    topic: "Missing measurement",
    prompt: "Why does reading `result[0].data[\"meas\"].get_counts()` fail after running this snippet?",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.primitives import StatevectorSampler",
      "",
      "qc = QuantumCircuit(1)",
      "qc.h(0)",
      "result = StatevectorSampler().run([qc], shots=512).result()",
    ].join("\n"),
    options: [
      "`qc.measure_all()` is missing, so no `meas` classical register was recorded",
      "`qc.draw()` must be called before `StatevectorSampler().run(...)`",
      "`shots` must always be 1024 for single-qubit circuits",
      "`StatevectorSampler` only accepts 2-qubit or 3-qubit circuits",
    ],
    answer: 0,
    explanation: "`StatevectorSampler` samples classical measurement registers. Call `qc.measure_all()` before running the sampler.",
  },
  {
    id: 5,
    kind: "Spot the bug",
    topic: "Estimator trap",
    prompt: "What is the bug in this `StatevectorEstimator` expectation-value calculation?",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.primitives import StatevectorEstimator",
      "from qiskit.quantum_info import SparsePauliOp",
      "",
      "qc = QuantumCircuit(1)",
      "qc.h(0)",
      "qc.measure_all()",
      'ev = StatevectorEstimator().run([(qc, SparsePauliOp("Z"))]).result()[0].data.evs',
    ].join("\n"),
    options: [
      '`SparsePauliOp("Z")` is invalid for a 1-qubit circuit',
      "Circuits passed to `StatevectorEstimator` must not include measurements",
      "`StatevectorEstimator` requires `shots=512` as a positional argument",
      "`.data.evs` only exists on `StatevectorSampler` results",
    ],
    answer: 1,
    explanation: "`StatevectorEstimator` computes `⟨ψ|O|ψ⟩` directly from the quantum statevector, so `qc` must not contain `measure_all()`.",
  },
  {
    id: 6,
    kind: "Output",
    topic: "Phase interference",
    prompt: "`H` creates `|+⟩`, `Z` flips its phase to `|−⟩`, and the second `H` interferes the amplitudes. What is measured?",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.primitives import StatevectorSampler",
      "",
      "qc = QuantumCircuit(1)",
      "qc.h(0)",
      "qc.z(0)",
      "qc.h(0)",
      "qc.measure_all()",
    ].join("\n"),
    options: [
      "'0' on 100% of shots",
      "'1' on 100% of shots",
      "A 50/50 split between '0' and '1'",
      "Zero counts because `Z` cancels `H`",
    ],
    answer: 1,
    explanation: "`H·Z·H` equals Pauli-`X`! Constructive and destructive interference cancel `|0⟩` and leave `|1⟩` with probability `1.0`.",
  },
  {
    id: 7,
    kind: "Output",
    topic: "3-qubit bit order",
    prompt: "In Qiskit's little-endian `|q2 q1 q0⟩` ordering, which basis state does `qc.x(2)` prepare?",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.quantum_info import Statevector",
      "",
      "qc = QuantumCircuit(3)",
      "qc.x(2)",
      "state = Statevector.from_instruction(qc)",
    ].join("\n"),
    options: ["|001⟩", "|010⟩", "|100⟩", "|110⟩"],
    answer: 2,
    explanation: "In `|q2 q1 q0⟩`, `q2` is the leftmost bit and `q0` is the rightmost bit, so flipping `q2` produces `|100⟩`.",
  },
  {
    id: 8,
    kind: "Output",
    topic: "Gate count vs depth",
    prompt: "`qc.h(0)` and `qc.x(1)` act on disjoint wires before `qc.cx(0, 1)`. What does `print(qc.size(), qc.depth())` print?",
    code: [
      "from qiskit import QuantumCircuit",
      "",
      "qc = QuantumCircuit(2)",
      "qc.h(0)",
      "qc.x(1)",
      "qc.cx(0, 1)",
      "print(qc.size(), qc.depth())",
    ].join("\n"),
    options: ["3 3", "3 2", "2 2", "3 1"],
    answer: 1,
    explanation: "`qc.size()` counts all `3` gates, while `qc.depth()` counts sequential layers: `h(0)` and `x(1)` share layer 1, and `cx(0, 1)` forms layer 2.",
  },
  {
    id: 9,
    kind: "Spot the bug",
    topic: "V2 local primitives",
    prompt: "Which built-in class in `qiskit.primitives` runs local shot-based sampling in Qiskit 2.6.3 without external packages?",
    code: [
      "from qiskit import QuantumCircuit",
      "from qiskit.primitives import ???",
      "",
      "qc = QuantumCircuit(2)",
      "qc.h(0)",
      "qc.cx(0, 1)",
      "qc.measure_all()",
    ].join("\n"),
    options: ["AerSimulator", "BasicAer", "StatevectorSampler", "SamplerV1"],
    answer: 2,
    explanation: "`StatevectorSampler` is Qiskit 2.x's built-in V2 reference sampler—no `Aer` or `BasicAer` import is used.",
  },
  {
    id: 10,
    kind: "Spot the bug",
    topic: "Transpile for hardware",
    prompt: "Before submitting `qc` to an IBM Quantum Open Plan backend via `SamplerV2(mode=backend)`, which step is required?",
    code: [
      "from qiskit.transpiler import generate_preset_pass_manager",
      "from qiskit_ibm_runtime import SamplerV2",
      "",
      "pm = generate_preset_pass_manager(backend=backend, optimization_level=1)",
      "isa_circuit = pm.run(qc)",
      "result = SamplerV2(mode=backend).run([isa_circuit], shots=512).result()",
    ].join("\n"),
    options: [
      "Compile `qc` into `isa_circuit = pm.run(qc)` so every gate matches the backend's native ISA",
      "Wrap the Open Plan job inside a multi-job `Session(backend=backend)`",
      "Remove `qc.measure_all()` before calling `SamplerV2`",
      "Call `execute(qc, backend)` to pre-validate the circuit",
    ],
    answer: 0,
    explanation: "V2 Runtime primitives require ISA circuits compiled via `generate_preset_pass_manager(backend=backend, ...).run(qc)`, and Open Plan jobs run in job mode (`mode=backend`) rather than `Session`.",
  },
];
