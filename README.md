# Maroon Quantum Lab

Build a clean, dark-mode-first educational web app called "Project MN Q2" (with a light/dark mode toggle) designed for first-year CSE Quantum Computing students to learn Qiskit hands-on.

Visual Style & Maroon Theme:
- Rich, modern maroon aesthetic rather than generic neon sci-fi.
- Dark mode (default): deep charcoal-obsidian background (#0F0A0C), elevated burgundy-slate cards (#1A1115) with subtle maroon borders (#3A1C26), primary royal maroon (#800020 / #9F1239) for buttons and active states, crisp rose-crimson highlights (#FB7185) for high-contrast code/chart accents, and warm off-white typography (#F8F4F5).
- Light mode: clean warm-ivory background (#FDFBFC), white cards, deep maroon (#800020) headers/buttons, and muted rose borders.
- Minimal, interactive, Brilliant.org-inspired layout with zero walls of text.

Strict Technical Accuracy (Qiskit SDK 2.6.3 ONLY):
- Every generated code snippet, lesson, and quiz must use ONLY modern Qiskit 2.x APIs (`from qiskit import QuantumCircuit`, `from qiskit.primitives import StatevectorSampler, StatevectorEstimator`, `from qiskit.transpiler import generate_preset_pass_manager`, `from qiskit.quantum_info import Statevector`).
- NEVER show deprecated/removed APIs as valid (`execute()`, `from qiskit import Aer`, `BasicAer`, or `result.get_counts()`).
- Read V2 Sampler counts strictly with `result[0].data["meas"].get_counts()`.
- Clearly explain and visualize Qiskit's little-endian bit ordering (`|q1 q0⟩`, where qubit 0 is the rightmost bit).

Build 4 Clean Interactive Views (all client-side with zero backend required):
1. Learning Path (6 bite-sized modules):
   - (1) Installing Qiskit 2.6 in a Python venv (`pip install qiskit`), (2) Building `QuantumCircuit`s & `qc.draw()`, (3) Statevectors & Little-Endian Order, (4) V2 Primitives (`StatevectorSampler` & `StatevectorEstimator`), (5) Transpilation & Circuit Depth (`generate_preset_pass_manager`), (6) Running on Real Hardware via IBM Quantum Open Plan.
   - Each module includes short intuition, a copyable Qiskit 2.6 code block, and a "Common Beginner Trap" callout.

2. Circuit-to-Qiskit Studio (Interactive Sandbox):
   - 1–3 qubit circuit builder with clickable gates (`H`, `X`, `Y`, `Z`, `S`, `T`, `CNOT`, `CZ`, `SWAP`), Undo, Reset, shots slider, and presets (Superposition, Bell State, GHZ State).
   - Run an exact client-side TypeScript complex-number statevector simulator + simulated shot sampling so probabilities, counts, circuit depth, gate count, and ASCII circuit preview update live.
   - Side-by-side live auto-generated, copyable Python Qiskit 2.6.3 script matching the exact circuit built on screen (including `qc.measure_all()` and `StatevectorSampler().run([qc], shots=...)`).

3. "Why Your Tutorial Broke" Cheat Sheet:
   - Searchable side-by-side comparison cards showing broken old Qiskit 0.x/1.x code vs fixed Qiskit 2.6 code (e.g., `execute()` -> `StatevectorSampler`, `Aer.get_backend()` -> `StatevectorSampler`/`StatevectorEstimator`, `result.get_counts()` -> `result[0].data["meas"].get_counts()`).

4. Spot-the-Bug & Output Quizzes:
   - 10 multiple-choice Qiskit coding questions covering bit-ordering traps, missing measurements, and V1 vs V2 primitive errors, with instant feedback, score tracking, and short explanations.

Add a clean footer branded "Project MN Q2" with a contributors line so teammates can be credited easily. Keep all simulation logic inside `src/lib/quantum.ts` so a Python FastAPI/Qiskit backend can optionally be plugged in later.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/67cc4941-62b7-480a-a12c-32adf529cfea).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
