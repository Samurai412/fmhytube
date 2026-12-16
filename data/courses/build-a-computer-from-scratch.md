# Build a Computer from Scratch — Companion Course Pack

**Format:** Watch (verified human-narrated video) → Read (2–4 min companion text lesson) → Lab (always-present interactive digital-logic & CPU workbench) → Practice (quizzes + Study Scratchpad exercise)

**Target Learner:** Programmers and curious self-learners who want to understand how hardware executes code—from a single voltage-controlled transistor switch up to an 8-bit CPU, assembly, and pipelines.

## Course-Level Intended Learning Outcomes (ILOs)

By the end of this course, you will be able to:

1. **Encode** integers, negative numbers (two's complement), text (ASCII), and IEEE 754 floats in binary/hex.

2. **Construct** core logic gates (NOT, NAND, AND, OR, XOR), multiplexers, decoders, and a multi-bit adder from transistors and Boolean algebra.

3. **Design** an opcode-driven Arithmetic Logic Unit (ALU) with Zero, Carry, and Negative status flags.

4. **Build** sequential memory circuits—SR/D latches, edge-triggered flip-flops, 8-bit registers, binary counters, and addressable static RAM.

5. **Assemble** a working 8-bit Von Neumann CPU on a shared tri-state bus with an ISA and microcoded Fetch–Decode–Execute control unit.

6. **Program** the CPU in assembly (loops, branches, subroutines, memory-mapped I/O) and explain how pipelining and L1/L2/L3 caches scale it to modern hardware.

# Module 1: Bits, Switches & Logic Gates

## Lesson 1.1: Binary, Hex & Data Representation

**Watch:** [Representing Numbers and Letters with Binary](https://www.youtube.com/watch?v=1GSjbWt0c9M) — *CrashCourse (10:45)*

**ILO:** Convert decimal/binary/hex; explain bit encoding of integers & ASCII.

### Companion Text Lesson

> **Bridge Note:** Hardware only knows two stable voltage states: **LOW** (`0`, ~0V) and **HIGH** (`1`, ~5V or 3.3V). Every number, character, instruction, and pixel in a computer is just a convention for interpreting groups of those bits.

1. **Positional Binary (Base-2):** An 8-bit unsigned byte $b_7 b_6 b_5 b_4 b_3 b_2 b_1 b_0$ sums powers of two from $2^7 = 128$ down to $2^0 = 1$:
   * `01000001` $= 64 + 1 = 65$.
   * Maximum 8-bit unsigned value: `11111111` $= 2^8 - 1 = 255$.

2. **Hexadecimal (Base-16) Shorthand:** Writing 8 or 64 binary digits is error-prone. Because $16 = 2^4$, **one hex digit (`0`–`F`) maps cleanly to exactly 4 bits (a nibble)**:

| Binary Nibble | Decimal | Hex |
| :--- | :---: | :---: |
| `0000` – `1001` | 0 – 9 | `0` – `9` |
| `1010` | 10 | `A` |
| `1011` | 11 | `B` |
| `1100` | 12 | `C` |
| `1101` | 13 | `D` |
| `1110` | 14 | `E` |
| `1111` | 15 | `F` |

   * Example: `0100 0001` splits into `0100` (`4`) and `0001` (`1`), written `0x41`.

3. **ASCII Text Encoding:** ASCII assigns 7-bit codes (`0x00`–`0x7F`) to characters:
   * `'0'` = `48` (`0x30`), `'A'` = `65` (`0x41`), `'a'` = `97` (`0x61`).
   * Notice `'a' - 'A' = 32` (`0x20`), which is a **single bit flip** at bit 5 (`00100000`)!

> **Common Trap:** The integer `5` (`0x05`, binary `00000101`) is **not** the ASCII character `'5'` (`0x35`, decimal `53`, binary `00110101`). Mixing up raw integer values with ASCII character codes is a classic source of off-by-48 bugs in parsers and serial monitors.

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Convert the 3-character string `"Hi!"` into raw bytes:
1. Look up or derive the decimal ASCII codes for `'H'`, `'i'`, and `'!'` (hint: `'A'` is 65, `'a'` is 97, `'!'` is 33).
2. Express each byte in **8-bit binary** and **2-digit hexadecimal**.
3. Toggle the bits in the **Bit/Hex/ASCII Inspector** lab to verify all three bytes.

**Self-Check Rubric:**

* [ ] Converted `'H'` (72), `'i'` (105), and `'!'` (33) accurately.
* [ ] Verified each 8-bit binary nibble splits cleanly into 2 hex digits.
* [ ] Confirmed uppercase `'H'` vs lowercase `'i'` differs in bit 5 (`0x20`).

<details>
<summary>Worked Model Solution</summary>

* `'H'` = 72 = `0100 1000` = `0x48`
* `'i'` = 105 = `0110 1001` = `0x69`
* `'!'` = 33 = `0010 0001` = `0x21`
* Full byte sequence: `48 69 21`.

</details>

## Lesson 1.2: Transistors as Electronic Switches

**Watch:** [How do Transistors Build into a CPU?](https://www.youtube.com/watch?v=_Pqfjer8-O4) — *Branch Education (26:45; core 0:00–10:45)*

**ILO:** Explain how a MOSFET/BJT acts as a voltage switch and builds an inverter.

### Companion Text Lesson

> **Bridge Note:** Mechanical relays click slowly and wear out. An **NMOS transistor** is a microscopic voltage-controlled switch with three terminals: **Gate** (control), **Drain** (top), and **Source** (bottom). No moving parts—just an electric field opening or closing a silicon channel.

1. **NMOS Switch Behavior:**
   * **Gate = `1` (HIGH):** Channel conducts; Drain connects directly to Source.
   * **Gate = `0` (LOW):** Channel is open (high-impedance `Z`); no current flows.

2. **Building a NOT Gate (Inverter) with a Pull-Up Resistor:**
   * Connect **VCC (`1`)** through a **pull-up resistor** to the output node `Y`.
   * Connect an **NMOS transistor** with Drain = `Y`, Source = **GND (`0`)**, and Gate = input `A`.
   * When `A = 0`: the NMOS is OFF (`Z`), so the pull-up resistor gently pulls `Y` up to `1`.
   * When `A = 1`: the NMOS turns ON, shorting `Y` directly to `GND` (`0`). The strong path to ground overpowers the resistor, so `Y = 0`.

| Input `A` | NMOS Switch | Path to `Y` | Output `Y` |
| :---: | :---: | :--- | :---: |
| `0` | OFF (`Z`) | Pull-up resistor → VCC | `1` |
| `1` | ON | Strong NMOS → GND | `0` |

> **Common Trap:** Never wire `VCC` directly to `GND` through a transistor without a pull-up resistor (or a complementary PMOS transistor in CMOS). Without the resistor limiting current, turning the NMOS ON creates a direct short circuit across the power supply!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Trace a **2-input NOR gate** built from one pull-up resistor and **two NMOS transistors in parallel** (both Drains tied to `Y`, both Sources tied to `GND`, Gates driven by `A` and `B`):
1. Fill out the 4-row truth table for `(A, B) -> Y`.
2. Explain what happens when `A = 1, B = 0`.
3. Why does putting the two switches in **parallel** produce NOR instead of NAND?

**Self-Check Rubric:**

* [ ] Listed all 4 input combinations `(0,0), (0,1), (1,0), (1,1)` with outputs `1, 0, 0, 0`.
* [ ] Explained that if *either* transistor turns ON, `Y` is pulled to `GND` (`0`).
* [ ] Contrasted parallel pull-down (OR-then-invert = NOR) with series pull-down (AND-then-invert = NAND).

<details>
<summary>Worked Model Solution</summary>

1. `(0,0)->1`, `(0,1)->0`, `(1,0)->0`, `(1,1)->0`.
2. With `A = 1`, transistor A conducts and shorts `Y` to `GND`, overpowering the pull-up resistor regardless of `B`.
3. Parallel paths mean `Y` drops to `0` if `A OR B` is `1`, which is `NOT(A OR B) = NOR`.

</details>

## Lesson 1.3: Logic Gates & NAND Universality

**Watch:** [Making logic gates from transistors](https://www.youtube.com/watch?v=sTu3LwpF6XI) — *Ben Eater (13:01)*

**ILO:** Build AND, OR, NOT, NAND from transistors; prove NAND is universal.

### Companion Text Lesson

> **Bridge Note:** In Lesson 1.2, parallel pull-down transistors built `NOR`. Putting **two NMOS transistors in series** between output `Y` and `GND` means *both* `A` and `B` must be `1` to pull `Y` down to `0`—giving us **NAND**.

1. **Series NMOS = NAND:**
   * `Y` is pulled up to `VCC` by a resistor.
   * Only when `A = 1` **AND** `B = 1` do both series transistors conduct, pulling `Y` to `0`.
   * For `(0,0)`, `(0,1)`, and `(1,0)`, the path to `GND` is broken, so `Y = 1`.

2. **Why NAND is Universal:** Once you have `NAND`, you never need another transistor-level circuit—you can build **every** Boolean gate from `NAND` alone:
   * **NOT(A):** Tie both inputs of a NAND together: `NAND(A, A) = NOT(A)`.
   * **AND(A, B):** Invert a NAND output: `NOT(NAND(A, B)) = NAND(NAND(A, B), NAND(A, B))`.
   * **OR(A, B):** Invert both inputs first, then NAND: `NAND(NOT(A), NOT(B))` (by De Morgan's Law).

| Gate | NAND Construction | Minimum NANDs |
| :--- | :--- | :---: |
| `NOT(A)` | `NAND(A, A)` | 1 |
| `AND(A, B)` | `NOT(NAND(A, B))` | 2 |
| `OR(A, B)` | `NAND(NOT(A), NOT(B))` | 3 |

> **Common Trap:** Real chips use **NAND** (and **NOR**) as primitive building blocks rather than `AND`/`OR` because an inverting transistor stage naturally uses fewer transistors and faster pull-down/pull-up networks. Building `AND` directly from NMOS requires a `NAND` followed by a `NOT`!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Prove algebraically (or via a 4-row truth table) that `NAND(NAND(A, A), NAND(B, B))` equals `A OR B`:
1. Write columns for `A`, `B`, `NA = NAND(A, A)`, `NB = NAND(B, B)`, and `NAND(NA, NB)`.
2. Verify the final column matches `A OR B` on all 4 rows.

**Self-Check Rubric:**

* [ ] Evaluated `NAND(A, A)` as `NOT A` and `NAND(B, B)` as `NOT B`.
* [ ] Evaluated `NAND(NOT A, NOT B)` on all 4 rows (`0, 1, 1, 1`).
* [ ] Matched the standard OR truth table.

<details>
<summary>Worked Model Solution</summary>

| `A` | `B` | `NA` | `NB` | `NAND(NA, NB)` |
| :---: | :---: | :---: | :---: | :---: |
| `0` | `0` | `1` | `1` | `0` |
| `0` | `1` | `1` | `0` | `1` |
| `1` | `0` | `0` | `1` | `1` |
| `1` | `1` | `0` | `0` | `1` |

The final column `0, 1, 1, 1` is identical to `A OR B`.

</details>

# Module 2: Combinational Logic & Binary Arithmetic

## Lesson 2.1: Boolean Algebra & De Morgan's Laws

**Watch:** [De Morgan's Law in Boolean Algebra Explained](https://www.youtube.com/watch?v=W7YTfLaPWRY) — *ALL ABOUT ELECTRONICS (15:54)*

**ILO:** Simplify circuits via truth tables & De Morgan's; build XOR.

### Companion Text Lesson

> **Bridge Note:** Hardware costs area, power, and propagation delay per gate. Boolean algebra lets us transform a clumsy truth-table expression into a minimal gate network before wiring a single chip.

1. **De Morgan's Laws ("Break the bar, change the sign"):**
   * $\overline{A \cdot B} = \overline{A} + \overline{B}$ (NAND = OR of inverted inputs)
   * $\overline{A + B} = \overline{A} \cdot \overline{B}$ (NOR = AND of inverted inputs)

2. **Exclusive-OR (XOR):** Outputs `1` when `A` and `B` **differ**:
   * Standard sum-of-products: $A \oplus B = (A \cdot \overline{B}) + (\overline{A} \cdot B)$.
   * Naively, that takes 2 NOTs, 2 ANDs, and 1 OR (or 5+ NANDs).
   * Using a shared term $W = \overline{A \cdot B}$ (`NAND(A, B)`), we can build **XOR in just 4 NAND gates**:
     1. $W = \text{NAND}(A, B)$
     2. $X = \text{NAND}(A, W)$
     3. $Y = \text{NAND}(B, W)$
     4. $\text{Out} = \text{NAND}(X, Y)$

| `A` | `B` | `W = NAND(A,B)` | `X = NAND(A,W)` | `Y = NAND(B,W)` | `Out = NAND(X,Y)` |
| :---: | :---: | :---: | :---: | :---: | :---: |
| `0` | `0` | `1` | `1` | `1` | `0` |
| `0` | `1` | `1` | `1` | `0` | `1` |
| `1` | `0` | `1` | `0` | `1` | `1` |
| `1` | `1` | `0` | `1` | `1` | `0` |

> **Common Trap:** $\overline{A \cdot B}$ is **not** $\overline{A} \cdot \overline{B}$. Inverting an AND flips the operator to OR (`NAND` ≠ `AND` with inverted inputs). Always apply De Morgan's rule: break the negation bar *and* swap `AND` ↔ `OR`.

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Simplify the Boolean expression $F = \overline{(\overline{A} + B) \cdot (A + \overline{B})}$ using De Morgan's Laws:
1. Apply De Morgan's to the outer product.
2. Apply double-negation elimination ($\overline{\overline{X}} = X$) and simplify.
3. Identify which 2-input gate $F$ implements.

**Self-Check Rubric:**

* [ ] Converted the outer negated AND into an OR of two negated terms.
* [ ] Simplified $\overline{\overline{A} + B}$ to $A \cdot \overline{B}$ and $\overline{A + \overline{B}}$ to $\overline{A} \cdot B$.
* [ ] Recognized the result $A\overline{B} + \overline{A}B$ as **XOR**.

<details>
<summary>Worked Model Solution</summary>

1. $F = \overline{(\overline{A} + B)} + \overline{(A + \overline{B})}$
2. $F = (\overline{\overline{A}} \cdot \overline{B}) + (\overline{A} \cdot \overline{\overline{B}}) = A\overline{B} + \overline{A}B$
3. $F = A \oplus B$ (**XOR**).

</details>

## Lesson 2.2: Multiplexers, Decoders & Buses

**Watch:** [Experimenting with Buses and Three-State Logic](https://www.youtube.com/watch?v=_3cNcmli6xQ) — *Sebastian Lague (18:42)*

**ILO:** Route signals with MUXes, decoders, and tri-state buffers on a bus.

### Companion Text Lesson

> **Bridge Note:** A CPU cannot run dedicated wires from every register to every other register—wiring would explode quadratically. Instead, computers route data using **multiplexers (MUXes)**, **decoders**, and **tri-state buffers** sharing one common **bus**.

1. **2-to-1 Multiplexer (`MUX2`):** Selects between `D0` (when `S = 0`) and `D1` (when `S = 1`):
   * Boolean formula: $Y = (D_0 \cdot \overline{S}) + (D_1 \cdot S)$.

2. **2-to-4 Decoder (`DEC24`):** Takes a 2-bit binary address `(A1, A0)` and activates **exactly one** of 4 output lines (`Y0..Y3`):
   * `00` → `Y0=1`, `01` → `Y1=1`, `10` → `Y2=1`, `11` → `Y3=1`.

3. **Tri-State Buffer (`TRI_BUF`) & Shared Bus:**
   * Standard gates always drive `0` or `1`. A tri-state buffer adds a third output state: **`Z` (high-impedance / disconnected)** when `EN = 0`.
   * Multiple devices can wire their outputs to the same bus wire as long as a **Decoder** guarantees **at most one** `EN` line is `1` at any moment.

| `EN` | `IN` | `OUT` | Bus Effect |
| :---: | :---: | :---: | :--- |
| `0` | `0` or `1` | `Z` | Disconnected (floating) |
| `1` | `0` | `0` | Drives bus LOW |
| `1` | `1` | `1` | Drives bus HIGH |

> **Common Trap:** If two tri-state buffers have `EN = 1` at the same time and one drives `1` while the other drives `0`, you get **bus contention (`X`)**—a direct short between `VCC` and `GND` that corrupts data and can burn out real chips.

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Suppose 4 registers (`R0..R3`) share a 1-bit bus through 4 tri-state buffers, and their `EN` pins are driven by a 2-to-4 Decoder (`S1, S0`):
1. Which register drives the bus when `(S1, S0) = (1, 0)`?
2. Why is it impossible for `R1` and `R2` to cause bus contention if the decoder is wired properly?
3. What happens if nobody enables any buffer (`Z` on the bus)?

**Self-Check Rubric:**

* [ ] Identified `R2` (binary `10` = 2) as the active driver.
* [ ] Explained that a decoder's outputs are mutually exclusive (one-hot).
* [ ] Noted an undriven bus floats (`Z`) unless a weak pull-down/pull-up resistor sets a default.

<details>
<summary>Worked Model Solution</summary>

1. `(S1, S0) = (1, 0)` activates `Y2`, so **R2** drives the bus while `R0, R1, R3` output `Z`.
2. Because a 2-to-4 decoder is one-hot, only one `Y_i` is `1` at any time.
3. With all `EN = 0`, the bus is `Z` (floating / indeterminate unless pulled by a resistor).

</details>

## Lesson 2.3: Binary Addition: Adders

**Watch:** [Learn how computers add numbers and build a 4 bit adder](https://www.youtube.com/watch?v=wvJc9CZcvBc) — *Ben Eater (13:38)*

**ILO:** Build Half/Full Adders and chain them into a multi-bit ripple-carry adder.

### Companion Text Lesson

> **Bridge Note:** Binary addition works just like elementary-school decimal addition, column by column from right (LSB) to left (MSB), except a column carries whenever the sum reaches `2` (`10₂`).

1. **Half Adder (`A + B`):** Adds two 1-bit inputs (no carry-in):
   * $\text{Sum} = A \oplus B$ (`XOR`)
   * $\text{Carry} = A \cdot B$ (`AND`)

2. **Full Adder (`A + B + Cin`):** Adds three 1-bit inputs by chaining **two Half Adders + one OR gate**:
   * $\text{Sum} = (A \oplus B) \oplus C_{\text{in}}$
   * $C_{\text{out}} = (A \cdot B) + (C_{\text{in}} \cdot (A \oplus B))$

| `A` | `B` | `Cin` | `Sum` | `Cout` |
| :---: | :---: | :---: | :---: | :---: |
| `0` | `0` | `0` | `0` | `0` |
| `0` | `1` | `0` | `1` | `0` |
| `1` | `1` | `0` | `0` | `1` |
| `1` | `1` | `1` | `1` | `1` |

3. **4-Bit Ripple-Carry Adder:** Chain 4 Full Adders by wiring `Cout` of bit $i$ into `Cin` of bit $i+1$, with `Cin₀ = 0`.
   * Example: `10 + 7` (`1010 + 0111`) = `0001` with `Cout = 1` (representing `16 + 1 = 17`, an unsigned 4-bit overflow!).

> **Common Trap:** Because bit 3 cannot finish computing until bit 2's carry arrives (which waits for bit 1, which waits for bit 0), ripple-carry delay grows linearly $O(n)$ with bit width. Wide 64-bit CPUs use **carry-lookahead** logic to compute carries in parallel.

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Hand-trace `1011 + 0110` (decimal `11 + 6`) through a 4-bit ripple-carry adder starting at bit 0 (`Cin₀ = 0`):
1. Write `(A_i, B_i, Cin_i) -> (Sum_i, Cout_i)` for bits `i = 0, 1, 2, 3`.
2. State the 4-bit result `S3 S2 S1 S0` and the final `Cout` flag.

**Self-Check Rubric:**

* [ ] Traced all 4 bit positions from LSB (`i=0`) to MSB (`i=3`).
* [ ] Propagated `Cout_i` into `Cin_{i+1}` at each stage.
* [ ] Obtained `S = 0001` and `Cout = 1` (total `17`).

<details>
<summary>Worked Model Solution</summary>

* Bit 0: `1 + 0 + 0` → `Sum=1, Cout=0`
* Bit 1: `1 + 1 + 0` → `Sum=0, Cout=1`
* Bit 2: `0 + 1 + 1` → `Sum=0, Cout=1`
* Bit 3: `1 + 0 + 1` → `Sum=0, Cout=1`
* Result: `0001` with `Cout = 1` (`16 + 1 = 17`).

</details>

# Module 3: Signed Numbers, ALU & Floating Point

## Lesson 3.1: Two's Complement & Subtraction

**Watch:** [Twos complement: Negative numbers in binary](https://www.youtube.com/watch?v=4qH4unVtJkE) — *Ben Eater (13:49)*

**ILO:** Represent signed integers; subtract by adding inverted bits + 1.

### Companion Text Lesson

> **Bridge Note:** Hardware shouldn't need a separate subtractor circuit if addition already works. **Two's complement** encodes negative numbers so that `A - B` is literally `A + (~B) + 1`—reusing the exact same adder!

1. **4-Bit Two's Complement Weights:** The MSB has **negative weight** ($-2^{n-1}$). For 4 bits, weights are `-8, +4, +2, +1` (range `-8` to `+7`):
   * `1110` $= -8 + 4 + 2 + 0 = -2$.
   * `1000` $= -8$.
   * `0111` $= +7$.

2. **Negating a Number:** Flip all bits (`~B`) and add `1`:
   * `+2` = `0010` → flip = `1101` → `+1` = `1110` (`-2`).

3. **Adder/Subtractor Hardware Trick:**
   * Put an `XOR` gate on each `B_i` input controlled by a `SUB` pin (`B_i XOR SUB`).
   * Wire `SUB` directly into `Cin₀` of the ripple-carry adder!
   * When `SUB = 0`: `B_i XOR 0 = B_i` and `Cin₀ = 0` → computes `A + B`.
   * When `SUB = 1`: `B_i XOR 1 = ~B_i` and `Cin₀ = 1` → computes `A + (~B) + 1 = A - B`.

| Operation | `SUB` | `B` after XOR | `Cin₀` | Result |
| :--- | :---: | :---: | :---: | :--- |
| `6 + 2` | `0` | `0010` | `0` | `1000` (unsigned `8`) |
| `6 - 2` | `1` | `1101` | `1` | `0100` (`+4`, `Cout=1`) |
| `3 - 5` | `1` | `1010` | `1` | `1110` (`-2`, `Cout=0`) |

> **Common Trap:** In two's complement, `Cout = 1` during subtraction means **no borrow** (`A >= B` unsigned), whereas `Cout = 0` means a borrow occurred (`A < B` unsigned). Also, signed overflow happens when adding two positives gives a negative (or two negatives give a positive)—distinct from unsigned `Cout`!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Using 4-bit two's complement (`-8..+7`), compute `3 - 5` via the Adder/Subtractor hardware method (`A + (~B) + 1`):
1. Write `A = 3` and `B = 5` in 4-bit binary.
2. Invert `B` (`~B`) and set `Cin₀ = 1`.
3. Add `A + (~B) + 1` and verify the 4-bit result equals `-2` (`1110`).

**Self-Check Rubric:**

* [ ] Encoded `3 = 0011` and `5 = 0101`.
* [ ] Computed `~5 = 1010` and added `Cin₀ = 1`.
* [ ] Obtained `1110` and verified `-8 + 4 + 2 = -2`.

<details>
<summary>Worked Model Solution</summary>

* `A = 0011`, `B = 0101` → `~B = 1010`.
* `0011 + 1010 + 1 = 1110` with `Cout = 0`.
* Interpreting `1110` in signed 4-bit two's complement: $-8 + 4 + 2 + 0 = -2$.

</details>

## Lesson 3.2: Designing the ALU

**Watch:** [How Computers Calculate - the ALU](https://www.youtube.com/watch?v=1I5ZMmrOfnA) — *CrashCourse (11:10)*

**ILO:** Combine arithmetic, bitwise logic, and a MUX with Z, C, N flags.

### Companion Text Lesson

> **Bridge Note:** An **Arithmetic Logic Unit (ALU)** doesn't "decide" which operation to run—it computes **all** candidate operations in parallel (Add, Sub, AND, OR, NOT) and uses an **opcode MUX** to select which result reaches the output bus.

1. **8-Bit Opcode ALU Architecture:**
   * Inputs: two 8-bit operands `A`, `B`, and a 3-bit `OP` selector:
     * `000` (`ADD`): `A + B`
     * `001` (`SUB`): `A - B`
     * `010` (`AND`): `A & B`
     * `011` (`OR`): `A | B`
     * `100` (`NOT`): `~A`
   * Outputs: 8-bit `Result` plus three 1-bit **Status Flags**.

2. **Status Flags (`Z`, `C`, `N`):**
   * **Zero (`Z`):** `1` iff all 8 result bits are `0` (`NOR` of all 8 output bits).
   * **Carry (`C`):** `Cout` from the 8-bit adder/subtractor (cleared to `0` for pure bitwise ops).
   * **Negative (`N`):** Copy of bit 7 (`Result[7]`, the two's complement sign bit).

| `OP` | Mnemonic | Example (`A=0x05, B=0x05`) | `Result` | `Z` | `C` | `N` |
| :---: | :---: | :--- | :---: | :---: | :---: | :---: |
| `000` | `ADD` | `5 + 5` | `0x0A` | `0` | `0` | `0` |
| `001` | `SUB` | `5 - 5` | `0x00` | `1` | `1` | `0` |
| `010` | `AND` | `5 & 5` | `0x05` | `0` | `0` | `0` |

> **Common Trap:** Beginners often forget that `SUB` sets `Z = 1` when `A == B`! That is literally how CPUs implement `CMP A, B` and `if (a == b)` branches: subtract `A - B`, throw away the result, and check the `Z` flag.

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Given 8-bit inputs `A = 0x03` (`00000011`) and `B = 0x05` (`00000101`):
1. Compute `Result` and flags `(Z, C, N)` for `OP = SUB` (`A - B`).
2. Compute `Result` and flags `(Z, C, N)` for `OP = OR` (`A | B`).

**Self-Check Rubric:**

* [ ] Computed `3 - 5 = -2` in 8-bit two's complement (`0xFE` = `11111110`).
* [ ] Set `Z=0, C=0, N=1` for `3 - 5`.
* [ ] Computed `0x03 | 0x05 = 0x07` with `Z=0, C=0, N=0`.

<details>
<summary>Worked Model Solution</summary>

1. `SUB`: `00000011 + 11111010 + 1 = 11111110` (`0xFE`, `-2`). Flags: `Z=0`, `C=0` (borrow), `N=1` (bit 7 is 1).
2. `OR`: `00000011 | 00000101 = 00000111` (`0x07`). Flags: `Z=0`, `C=0`, `N=0`.

</details>

## Lesson 3.3: Floating-Point & IEEE 754

**Watch:** [How Floating-Point Numbers Are Represented](https://www.youtube.com/watch?v=bbkcEiUjehk) — *Spanning Tree (9:56)*

**ILO:** Decode sign/exponent/mantissa bits; explain 0.1 + 0.2 != 0.3.

### Companion Text Lesson

> **Bridge Note:** Fixed-point integers can't represent both `0.000001` and `10^20` in 32 bits. **IEEE 754 single-precision (`float32`)** uses binary scientific notation: $(-1)^S \times (1.\text{Mantissa})_2 \times 2^{E - 127}$.

1. **32-Bit Layout:**
   * **Sign (`S`, 1 bit, bit 31):** `0` = positive, `1` = negative.
   * **Exponent (`E`, 8 bits, bits 30–23):** Stored with a **bias of 127**. To represent $2^k$, store $E = k + 127$.
   * **Mantissa / Fraction (`M`, 23 bits, bits 22–0):** Stores fractional bits after the implicit leading `1.` (for normalized numbers).

| Bit Field | Bits | Bias / Weight | Special Values (`E = 255`) |
| :--- | :---: | :--- | :--- |
| **Sign (`S`)** | 1 | `(-1)^S` | Sign of `±Inf` |
| **Exponent (`E`)** | 8 | `2^(E - 127)` | `E=255, M=0` → `±Infinity` |
| **Mantissa (`M`)** | 23 | `1 + sum(b_i * 2^-i)` | `E=255, M!=0` → `NaN` |

2. **Why `0.1 + 0.2 !== 0.3`:**
   * In base-10, `1/3` repeats forever (`0.3333...`).
   * In base-2, `1/10` (`0.1`) repeats forever (`0.0001100110011...₂`)!
   * Rounding `0.1` and `0.2` to 23 mantissa bits (or 52 bits in `float64`) introduces tiny ULP errors that accumulate to `0.30000000000000004` in `float64`.

> **Common Trap:** Never compare floating-point numbers with `a === b` after arithmetic. Use an epsilon tolerance (`Math.abs(a - b) < 1e-6`) or exact integer cents for financial calculations.

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Decode the 32-bit IEEE 754 hex value `0xC0400000` (`1 10000000 10000000000000000000000`):
1. Extract `S`, `E` (in decimal), and `M` (as `1 + fraction`).
2. Plug into $(-1)^S \times (1 + M) \times 2^{E - 127}$ to find the decimal value.

**Self-Check Rubric:**

* [ ] Identified `S = 1` (negative).
* [ ] Decoded `E = 128`, so exponent is `128 - 127 = 1`.
* [ ] Decoded mantissa as `1.5` (`1 + 0.5`) and final value `-3.0`.

<details>
<summary>Worked Model Solution</summary>

* `S = 1` → `(-1)^1 = -1`
* `E = 10000000₂ = 128` → `2^(128 - 127) = 2^1 = 2`
* `M = .1000...₂ = 0.5` → `1 + 0.5 = 1.5`
* Value = `-1 * 1.5 * 2 = -3.0`.

</details>

# Module 4: Sequential Logic, Registers & RAM

## Lesson 4.1: Clocks, Feedback & Latches

**Watch:** [D latch](https://www.youtube.com/watch?v=peCh_859q7Q) — *Ben Eater (9:16)*

**ILO:** Trace cross-coupled feedback memory in SR and gated D latches.

### Companion Text Lesson

> **Bridge Note:** Every circuit in Modules 1–3 was **combinational**—change an input, and the output forgets the past immediately. Memory requires **feedback**: wiring a gate's output back into its own input so a bit can hold itself in a stable loop.

1. **Cross-Coupled NOR SR Latch:**
   * Two `NOR` gates feed each other: `Q = NOR(R, Q̄)` and `Q̄ = NOR(S, Q)`.
   * **`S=1, R=0` (Set):** Forces `Q̄ = 0`, which lets `Q = 1`. When `S` returns to `0`, `Q=1` keeps `Q̄=0` locked!
   * **`S=0, R=1` (Reset):** Forces `Q = 0`, locking `Q̄ = 1`.
   * **`S=0, R=0` (Hold):** Remembers the last state.
   * **`S=1, R=1` (Forbidden):** Forces both `Q=0` and `Q̄=0`, violating `Q̄ = NOT(Q)`.

2. **Gated D Latch (Fixing the Forbidden State):**
   * Add two `AND` gates + one `NOT` gate in front of `S` and `R`:
     * `S = D & EN`, `R = (~D) & EN`.
   * Because `S` and `R` can never both be `1`, the forbidden state is impossible!
   * When `EN = 1` (transparent): `Q` follows `D`. When `EN = 0` (latched): `Q` holds the last value.

| `EN` | `D` | `Q (next)` | Mode |
| :---: | :---: | :---: | :--- |
| `0` | `0` or `1` | `Q (prev)` | **Hold** (ignores `D`) |
| `1` | `0` | `0` | Transparent Reset |
| `1` | `1` | `1` | Transparent Set |

> **Common Trap:** A gated D latch is **level-sensitive**—while `EN = 1`, any glitch or change on `D` passes straight through to `Q`. In a CPU where a register's output loops back through an ALU into its own input, a level-sensitive latch would race uncontrollably!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Trace a gated D Latch starting at `Q = 0`:
1. Set `D = 1, EN = 1` → what is `Q`?
2. Drop `EN = 0` while keeping `D = 1` → what is `Q`?
3. Now change `D = 0` while `EN = 0` → what is `Q`, and why?

**Self-Check Rubric:**

* [ ] Confirmed `Q` becomes `1` when `EN=1, D=1`.
* [ ] Confirmed `Q` stays `1` when `EN` drops to `0`.
* [ ] Explained that `EN=0` forces both `S=0` and `R=0`, putting the inner SR latch in Hold mode.

<details>
<summary>Worked Model Solution</summary>

1. `Q = 1` (transparent Set).
2. `Q = 1` (held).
3. `Q = 1` (still held). With `EN = 0`, both `AND` gates output `0`, so `S=0, R=0` regardless of `D`.

</details>

## Lesson 4.2: Flip-Flops & Registers

**Watch:** [How Do Computers Remember?](https://www.youtube.com/watch?v=I0-izyq6q5s) — *Sebastian Lague (19:32; flip-flops from 9:36)*

**ILO:** Distinguish latches from edge-triggered D flip-flops; build registers.

### Companion Text Lesson

> **Bridge Note:** To stop signals from racing around feedback loops, CPUs use **edge-triggered D Flip-Flops (`D-FF`)**. Instead of staying transparent while `CLK = 1`, a flip-flop samples `D` **only at the instant `CLK` rises from `0 → 1`**.

1. **Master–Slave D Flip-Flop (Two Cascaded D Latches):**
   * **Master latch** is enabled by `~CLK` (tracks `D` while `CLK = 0`).
   * **Slave latch** is enabled by `CLK` (isolated while `CLK = 0`).
   * On the **rising edge (`0 → 1`)**: Master freezes `D`, and Slave opens to copy Master's frozen value to `Q`. Any change to `D` *after* the rising edge is blocked by the closed Master!

2. **8-Bit Synchronous Register with `LOAD`:**
   * Bundle 8 `D-FF`s sharing one `CLK` wire.
   * Put a `2-to-1 MUX` in front of each `D` input controlled by `LOAD`:
     * `LOAD = 0`: feeds `Q` back into `D` (re-stores current byte on every clock tick).
     * `LOAD = 1`: feeds `DATA_IN` into `D` (captures new byte on the next rising clock edge).

| `LOAD` | `CLK` Edge | `Q (next)` | Action |
| :---: | :---: | :---: | :--- |
| `0` | `↑` (0→1) | `Q (prev)` | Hold existing byte |
| `1` | `↑` (0→1) | `DATA_IN` | Load new byte |
| `X` | `0` or `1` (steady) | `Q (prev)` | Ignore inputs |

> **Common Trap:** Never gate the `CLK` wire itself with `AND(CLK, LOAD)` to pause a register—clock gating skews timing and creates glitches. Always keep `CLK` clean and use a `LOAD` MUX on the `D` input!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Suppose an 8-bit register currently holds `0x2A`, and `DATA_IN = 0x7F`:
1. `LOAD = 1` and `CLK` stays steady at `1` (no rising edge). What does `Q` output?
2. `LOAD = 0` and `CLK` pulses `0 → 1`. What does `Q` output?
3. `LOAD = 1` and `CLK` pulses `0 → 1`. What does `Q` output?

**Self-Check Rubric:**

* [ ] Correctly kept `Q = 0x2A` when there is no rising clock edge.
* [ ] Correctly kept `Q = 0x2A` on rising edge when `LOAD = 0`.
* [ ] Updated `Q = 0x7F` only when `LOAD = 1` AND `CLK` rises `0 → 1`.

<details>
<summary>Worked Model Solution</summary>

1. `0x2A` (flip-flops ignore steady clock levels).
2. `0x2A` (`LOAD = 0` recirculates `Q` through the MUX).
3. `0x7F` (new value is latched on the rising edge).

</details>

## Lesson 4.3: Counters, RAM & Decoding

**Watch:** [Simulating 256 Bytes of RAM](https://www.youtube.com/watch?v=HGkuRp5HfH8) — *Sebastian Lague (25:49)*

**ILO:** Trace binary counters and address-decoded read/write in static RAM.

### Companion Text Lesson

> **Bridge Note:** A single register holds one byte. **Random Access Memory (RAM)** is simply an array of registers plus an **address decoder** that selects which single slot reads from or writes to the shared data bus.

1. **4-Bit Program Counter (`PC`):**
   * A 4-bit register (`0x0`–`0xF`) wired to a `+1` incrementer (`ADD4`).
   * Control pins:
     * `CE` (**Count Enable**): on `CLK ↑`, `PC ← (PC + 1) & 0xF`.
     * `JMP` / `LOAD`: on `CLK ↑`, `PC ← DATA_IN` (for jumps/branches).
     * `CO` (**Counter Out**): drives `PC` onto the bus via tri-state buffers.

2. **16-Byte Static RAM (`RAM16`):**
   * **4-bit Address (`A3..A0`)** feeds a **4-to-16 Decoder**, activating one of 16 word-select lines (`W0..W15`).
   * **Write (`WE = 1`):** `W_i & WE` enables `LOAD` on register `i`, storing `DATA_IN` on `CLK ↑`.
   * **Read (`OE = 1`):** `W_i & OE` enables register `i`'s tri-state buffer onto the shared data output.

| `WE` | `OE` | `ADDR` | Action |
| :---: | :---: | :---: | :--- |
| `1` | `0` | `0x05` | Write `DATA_IN` into `RAM[5]` on `CLK ↑` |
| `0` | `1` | `0x05` | Output `RAM[5]` onto bus |
| `0` | `0` | `any` | Output `Z` (disconnected) |

> **Common Trap:** Enabling both `WE = 1` and `OE = 1` simultaneously on a single-port RAM can cause the RAM to fight whatever is driving `DATA_IN` on the same bus. Keep `WE` and `OE` mutually exclusive!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Trace a 16-byte RAM + 4-bit PC:
1. Write `0xA3` to `ADDR = 0x4` (`WE=1, CLK ↑`), then set `WE=0, OE=1, ADDR=0x4`. What is on the output?
2. If `PC` starts at `0xE` and receives 3 clock ticks with `CE = 1` (`LOAD = 0`), what is `PC` after each tick?

**Self-Check Rubric:**

* [ ] Verified `RAM[0x4]` outputs `0xA3` when `OE = 1`.
* [ ] Traced `PC` wrapping around 4-bit overflow: `0xE → 0xF → 0x0 → 0x1`.

<details>
<summary>Worked Model Solution</summary>

1. Output is `0xA3`.
2. Tick 1: `0xF`; Tick 2: `0x0` (wraps modulo 16); Tick 3: `0x1`.

</details>

# Module 5: CPU Architecture, ISA & Microcode

## Lesson 5.1: Von Neumann & Shared Bus

**Watch:** [Bus architecture and how register transfers work](https://www.youtube.com/watch?v=QzWW-CBugZo) — *Ben Eater (9:36)*

**ILO:** Trace register-to-register transfers across a clocked tri-state bus.

### Companion Text Lesson

> **Bridge Note:** In a **Von Neumann** computer, both instructions and data live in the same RAM. The CPU connects `PC`, `MAR` (Memory Address Register), `RAM`, `IR` (Instruction Register), `Reg A`, `Reg B`, and `ALU` to **one shared 8-bit bus**.

1. **Active-High Control Lines:** Every module has an **OUT** pin (tri-state onto bus) and/or an **IN** pin (latches from bus on `CLK ↑`):
   * `CO` / `CE`: PC Out / PC Increment
   * `MI`: Memory Address Register In
   * `RO`: RAM Out onto bus
   * `II` / `IO`: Instruction Register In / Operand Out
   * `AI` / `AO`: Register A In / Out
   * `BI`: Register B In
   * `EO` / `SU`: ALU Out / Subtract mode
   * `OI`: Output Display In

2. **Executing a Transfer (`RAM[0x03] → Reg A`):**
   * Step 1: Assert `MI` + bus source (`IO` or `CO`) → `CLK ↑` latches address `0x03` into `MAR`.
   * Step 2: Assert `RO` + `AI` → `RAM[0x03]` drives the bus, and `CLK ↑` latches it into `Reg A`.

> **Common Trap:** Never assert two `OUT` pins (`CO` + `RO`, or `AO` + `EO`) on the same clock cycle—that causes **bus contention**. By contrast, asserting one `OUT` pin and *multiple* `IN` pins simultaneously is completely valid!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Suppose `Reg A = 5`, `Reg B = 3`, and `MAR = 0x04`. Which exact control pins must be active on a single clock tick to:
1. Copy `Reg A` into `Output Display`?
2. Compute `A + B` and store the sum back into `Reg A`?

**Self-Check Rubric:**

* [ ] Used `AO` + `OI` (only one `OUT` pin) to move `A → OUT`.
* [ ] Used `EO` + `AI` (with `SU = 0`) to latch ALU sum into `Reg A`.

<details>
<summary>Worked Model Solution</summary>

1. Assert `AO` (puts `Reg A` on bus) and `OI` (latches bus into `OUT` on `CLK ↑`).
2. Assert `EO` (puts `ALU` sum on bus) and `AI` (latches bus into `Reg A` on `CLK ↑`).

</details>

## Lesson 5.2: ISA & Machine Code

**Watch:** [Instructions & Programs](https://www.youtube.com/watch?v=zltgXvg6r3k) — *CrashCourse (10:36)*

**ILO:** Map assembly mnemonics to binary opcodes + operands in RAM.

### Companion Text Lesson

> **Bridge Note:** An **Instruction Set Architecture (ISA)** is the contract between software and hardware. In our 8-bit CPU, each instruction byte splits into a **4-bit Opcode** (high nibble, bits 7–4) and a **4-bit Operand** (low nibble, bits 3–0).

| Opcode | Mnemonic | Meaning |
| :---: | :---: | :--- |
| `0x0` | `NOP` | Do nothing |
| `0x1` | `LDA addr` | Load `A ← RAM[addr]` |
| `0x2` | `ADD addr` | Add `A ← A + RAM[addr]` |
| `0x3` | `SUB addr` | Subtract `A ← A - RAM[addr]` |
| `0x4` | `STA addr` | Store `RAM[addr] ← A` |
| `0x5` | `LDI val` | Load immediate `A ← val` (0–15) |
| `0xE` | `OUT` | Copy `A` to Output display |
| `0xF` | `HLT` | Halt clock |

* **Encoding Example:** `LDA 0xE` combines opcode `0x1` and operand `0xE` into byte **`0x1E`** (`0001 1110`).
* **Program + Data in Same RAM:** Place instructions at `0x00..0x04` and data constants at `0x0E..0x0F`.

> **Common Trap:** If your program forgets `HLT` (`0xF0`), the Program Counter keeps incrementing past your code and tries to execute your **data bytes** as instructions!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Hand-assemble this 5-instruction program into 8-bit hex bytes for `RAM[0x00..0x04]`, assuming `RAM[0x0E] = 0x07` and `RAM[0x0F] = 0x05`:
```
0x00: LDA 0xE
0x01: ADD 0xF
0x02: STA 0xD
0x03: OUT
0x04: HLT
```
What value appears on `OUT` and in `RAM[0x0D]`?

**Self-Check Rubric:**

* [ ] Encoded all 5 instructions as `1E`, `2F`, `4D`, `E0`, `F0`.
* [ ] Verified `OUT = 12` (`0x0C`) and `RAM[0x0D] = 0x0C`.

<details>
<summary>Worked Model Solution</summary>

* `0x00`: `0x1E` (`LDA 0xE`)
* `0x01`: `0x2F` (`ADD 0xF`)
* `0x02`: `0x4D` (`STA 0xD`)
* `0x03`: `0xE0` (`OUT`)
* `0x04`: `0xF0` (`HLT`)
* Result: `7 + 5 = 12` (`0x0C`) in both `OUT` and `RAM[0x0D]`.

</details>

## Lesson 5.3: Control Unit & Microcode

**Watch:** [8-bit CPU control logic: Part 2](https://www.youtube.com/watch?v=1b-b2_r9a7s) — *Ben Eater (17:19)*

**ILO:** Trace Fetch–Decode–Execute and microcode control words per tick.

### Companion Text Lesson

> **Bridge Note:** How does a single opcode like `0x1E` (`LDA 0xE`) orchestrate `PC`, `MAR`, `RAM`, `IR`, and `Reg A`? A **ring counter (`T0..T4`)** steps through micro-ticks, and a **Microcode ROM** looks up `(Opcode, Step)` to output a 16-bit control word on every tick.

1. **Universal Fetch Cycle (`T0–T1`, identical for every instruction):**
   * **`T0`:** `CO | MI` — Put `PC` on bus, latch into `MAR`.
   * **`T1`:** `RO | II | CE` — Read `RAM[MAR]` into `IR`, and increment `PC`.

2. **Execute Cycles (`T2–T4`, depend on Opcode in `IR[7:4]`):**
   * **`LDA` (`0x1`):**
     * `T2`: `IO | MI` (IR operand → `MAR`)
     * `T3`: `RO | AI` (`RAM[MAR]` → `Reg A`)
   * **`ADD` (`0x2`):**
     * `T2`: `IO | MI` (IR operand → `MAR`)
     * `T3`: `RO | BI` (`RAM[MAR]` → `Reg B`)
     * `T4`: `EO | AI` (`A + B` → `Reg A`)
   * **`OUT` (`0xE`):**
     * `T2`: `AO | OI` (`Reg A` → `OUT`)

| Tick | `FETCH` | `LDA` | `ADD` | `OUT` |
| :---: | :--- | :--- | :--- | :--- |
| `T0` | `CO \| MI` | `CO \| MI` | `CO \| MI` | `CO \| MI` |
| `T1` | `RO \| II \| CE` | `RO \| II \| CE` | `RO \| II \| CE` | `RO \| II \| CE` |
| `T2` | — | `IO \| MI` | `IO \| MI` | `AO \| OI` |
| `T3` | — | `RO \| AI` | `RO \| BI` | `NOP` |
| `T4` | — | `NOP` | `EO \| AI` | `NOP` |

> **Common Trap:** Forgetting `CE` during `T1` leaves `PC` stuck at `0x00` forever, re-fetching the first instruction in an infinite loop. And putting `RO | BI` and `EO | AI` in the same tick (`T3`) would cause bus contention because both `RO` and `EO` drive the bus!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Write the `T2–T4` microcode control words for **`SUB addr`** (`0x3`) and **`STA addr`** (`0x4`):
1. Which extra control bit must `SUB` assert on `T4` compared to `ADD`?
2. For `STA addr`, after `T2: IO | MI`, which two pins move `Reg A` into `RAM[MAR]` on `T3`?

**Self-Check Rubric:**

* [ ] Added `SU` to `T4` for `SUB` (`EO | AI | SU`).
* [ ] Used `AO | RI` (RAM In) on `T3` for `STA`.

<details>
<summary>Worked Model Solution</summary>

* **`SUB`:** `T2: IO | MI`, `T3: RO | BI`, `T4: EO | AI | SU`.
* **`STA`:** `T2: IO | MI`, `T3: AO | RI`, `T4: NOP`.

</details>

# Module 6: Assembly, I/O & Modern Processors

## Lesson 6.1: Assembly: Loops & Flags

**Watch:** [How computer processors run conditions and loops](https://www.youtube.com/watch?v=Ui6QyzcD3_E) — *Core Dumped (17:03)*

**ILO:** Use ALU flags (JZ, JC) and JMP to write loops in assembly.

### Companion Text Lesson

> **Bridge Note:** High-level `while` loops and `if` statements do not exist in hardware. They compile down to **unconditional jumps (`JMP`)** and **conditional branches (`JZ`, `JC`)** that inspect the ALU's **Zero (`Z`)** and **Carry (`C`)** flags latched from the previous instruction.

1. **Branch Instructions:**
   * `JMP label` (`0x6`): Always sets `PC ← label`.
   * `JC label` (`0x7`): Sets `PC ← label` only if `C == 1` (carry/borrow-clear).
   * `JZ label` (`0x8`): Sets `PC ← label` only if `Z == 1` (last ALU result was `0`).

2. **Countdown Loop Pattern:**
   ```asm
        LDI 5       ; A = 5
   loop:
        OUT         ; display A
        SUB one     ; A = A - 1 (updates Z flag!)
        JZ  done    ; exit if A == 0
        JMP loop    ; otherwise repeat
   done:
        HLT
   ```

> **Common Trap:** Conditional jumps read the **latched** `Z` and `C` flags from the most recent `ADD` or `SUB`—not from `LDA` or `OUT`. If you run `SUB` and forget to check `JZ` before another arithmetic instruction overwrites the flags, your branch condition is lost!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Trace the countdown loop above starting at `A = 3` (`one = 1`):
1. List the values printed by `OUT` before `HLT` runs.
2. What are `Z` and `A` when `JZ done` finally triggers?

**Self-Check Rubric:**

* [ ] Listed `3, 2, 1` as the `OUT` sequence.
* [ ] Verified `A = 0` and `Z = 1` on the third `SUB one`.

<details>
<summary>Worked Model Solution</summary>

1. `OUT` prints `3`, `2`, `1`.
2. After printing `1`, `SUB one` computes `1 - 1 = 0`, setting `Z = 1`, so `JZ done` jumps to `HLT`.

</details>

## Lesson 6.2: Stack, Subroutines & MMIO

**Watch:** [How CPUs Interact with So Many Different Devices](https://www.youtube.com/watch?v=tadUeiNe5-g) — *Core Dumped (23:28)*

**ILO:** Trace SP for CALL/RET and peripheral control via Memory-Mapped I/O.

### Companion Text Lesson

> **Bridge Note:** Two mechanisms turn a simple calculator CPU into a real computer: a **Stack Pointer (`SP`)** for reusable subroutines (`CALL`/`RET`), and **Memory-Mapped I/O (MMIO)** so writing to special addresses talks directly to displays, LEDs, and keyboards.

1. **The Stack (`SP`, `PUSH`, `POP`, `CALL`, `RET`):**
   * `SP` starts at the top of RAM (`0xEF`) and grows **downward**.
   * `PUSH` / `CALL`: writes `Reg A` (or return `PC`) to `RAM[SP]`, then decrements `SP`.
   * `POP` / `RET`: increments `SP`, then reads `RAM[SP]` into `Reg A` (or `PC`).

2. **Memory-Mapped I/O (MMIO):**
   * Address decoder reserves high addresses for hardware peripherals instead of RAM:
     * `0xF0`: **7-Segment Display** (renders low nibble/byte as hex/digit).
     * `0xF1–0xF8`: **8×8 LED Matrix** (each byte lights up 8 pixels in a row).
   * Writing to a screen requires zero new CPU instructions—just `STA 0xF0`!

> **Common Trap:** Every `PUSH` inside a subroutine must be matched by a `POP` before `RET`. If you leave an extra byte on the stack, `RET` pops your data byte into `PC` and jumps into garbage!

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Trace `SP` (initially `0xEF`) through: `CALL draw` (at `PC = 0x02`), inside `draw`: `PUSH`, `POP`, `RET`:
1. What is `SP` immediately after `CALL draw`?
2. What is `SP` after `PUSH`?
3. What is `SP` after `POP` and `RET`, and what `PC` does `RET` resume at?

**Self-Check Rubric:**

* [ ] Decremented `SP` on `CALL` (`0xEE`) and `PUSH` (`0xED`).
* [ ] Incremented `SP` back on `POP` (`0xEE`) and `RET` (`0xEF`).
* [ ] Resumed at `PC = 0x03` (instruction after `CALL`).

<details>
<summary>Worked Model Solution</summary>

1. After `CALL draw`: `RAM[0xEF] = 0x03`, `SP = 0xEE`.
2. After `PUSH`: `RAM[0xEE] = A`, `SP = 0xED`.
3. After `POP`: `SP = 0xEE`; after `RET`: `PC = 0x03`, `SP = 0xEF`.

</details>

## Lesson 6.3 (Capstone): Modern CPUs: Pipelines & Caches

**Watch:** [Advanced CPU Designs](https://www.youtube.com/watch?v=rtAlC5J1U40) — *CrashCourse (12:23)*

**ILO:** Explain 5-stage pipelining, hazards, and L1/L2/L3 cache locality.

### Companion Text Lesson

> **Bridge Note:** Our 8-bit CPU finishes one entire instruction before starting the next. Modern CPUs overlap 5 instructions at once in a **5-stage pipeline (`IF → ID → EX → MEM → WB`)** and hide slow DRAM latency behind fast **L1/L2/L3 SRAM caches**.

1. **5-Stage Pipeline & Data Hazards:**
   * Stages: **IF** (Instruction Fetch), **ID** (Decode), **EX** (Execute/ALU), **MEM** (Memory), **WB** (Write-Back).
   * **RAW (Read-After-Write) Hazard:** If Instruction 2 reads `R1` before Instruction 1 reaches `WB`, naive hardware must **stall** (insert NOP bubbles).
   * **Forwarding (Bypassing):** A wire from `EX/MEM` directly back into the ALU input delivers Instruction 1's result immediately with **zero stall cycles**.

2. **Cache Hierarchy & Spatial Locality:**
   * Register (`<1 ns`) → **L1** (`~1 ns`) → **L2** (`~4 ns`) → **L3** (`~15 ns`) → **DRAM** (`~80 ns`).
   * Caches fetch entire **cache lines** (e.g., 4 or 64 consecutive bytes) on a miss.
   * **Row-major** matrix traversal (`A[r][0], A[r][1], ...`) hits consecutive bytes in the same cache line (**high hit rate**), while **column-major** jumps across rows and thrashes the cache.

> **Common Trap:** Pipelining does **not** reduce the latency of a single instruction (it can even increase it slightly due to pipeline registers). It multiplies **throughput**—completing up to 1 instruction per clock cycle (`CPI ≈ 1`).

### Quick Check Quiz

<!-- Quizzes coming soon -->

### Study Scratchpad Exercise

Consider a 4×4 matrix stored in row-major order (`0x00..0x0F`) on a 4-line direct-mapped cache where each cache line holds 4 consecutive bytes:
1. How many cache misses occur during a **row-major** scan of all 16 bytes?
2. How many cache misses occur during a **column-major** scan (`0, 4, 8, 12, 1, 5, ...`) if all 4 rows map to different lines vs. if the cache only has 2 lines?

**Self-Check Rubric:**

* [ ] Computed 4 misses / 12 hits (75% hit rate) for row-major.
* [ ] Recognized column-major causes 16 misses (0% hit rate) on a 2-line cache due to conflict evictions.

<details>
<summary>Worked Model Solution</summary>

1. **Row-major:** Only the first element of each 4-byte row misses (`4 misses, 12 hits` = **75% hit rate**).
2. **Column-major (2-line cache):** Every step jumps +4 bytes, evicting the previous line before returning (`16 misses, 0 hits` = **0% hit rate**).

</details>
