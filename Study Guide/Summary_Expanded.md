# CSEg 4207 — Microcomputer and Interfacing: Expanded Study Guide (Chapters 1–6)

> **Course Focus:** About **80% of the exam** focuses on **Chapters 1 to 3** (Introduction, 8086 Architecture/Pins/Bus Operation, and 8086 Assembly Programming). Chapters 4–6 cover Directives/Procedures/Macros/Interrupts, Interfacing Fundamentals, and Memory Devices & Interfacing.
>
> **Note on source slides:** This guide expands on `Summary.pdf` with deeper intuition, bit-by-bit worked examples, ASCII diagrams, and exam tips. Verified corrections to errors/typos in the original lecture slides are explicitly flagged with **Slide Error / Typo Note**.

---

## Chapter 1: Introduction to Microcomputers and Microprocessors

*Sources: Lecture01, MI_01_Introduction*

### 1.1 Core Definitions (Don't Mix These Up!)

These three terms sound similar, and exam questions frequently test the exact boundary between them:

- **Microprocessor (µP, MPU):** A single programmable electronic chip that functions **only as the CPU** of a computer. It fetches binary instructions from memory, decodes them, performs arithmetic/logic operations on numbers, and outputs results.
  - Because it contains *only* the CPU core (no full RAM, ROM, or peripheral I/O on-chip), it **requires external memory and I/O chips** to form a working computer.
  - *Examples:* Intel 8086, Motorola M68000, MIPS, SPARC, Intel Pentium.
- **Microcomputer:** A small, relatively inexpensive, **complete computer system** built *around* a microprocessor: `CPU (µP) + Memory (RAM/ROM) + I/O + Storage + Buses`.
  - Think of the word **"complete"** as the exam keyword distinguishing a microcomputer from a microprocessor.
  - *Examples:* Desktop PC, Mac, Raspberry Pi, smartphone.
- **Microcontroller (µC, MCU):** A **system-on-a-chip (SoC)** that integrates the **CPU, RAM, ROM, I/O ports, and timers** all onto one single IC, designed for a **specific dedicated control task** (embedded systems).
  - *Examples:* Microchip PIC, STMicroelectronics STM32, Espressif ESP32.

> **Exam Tip:** If a question mentions *"RAM, ROM, I/O ports, and timers on a single chip"* → **Microcontroller**. If it says *"complete computer system built around a microprocessor"* → **Microcomputer**. If it says *"programmable chip acting as the CPU"* → **Microprocessor**.

### 1.2 Parts of a Microcomputer System

```text
                ┌─────────────────────────┐
                │   Microprocessor (CPU)  │
                │  (ALU, Registers, CU,   │
                │   modern: MMU, Cache)   │
                └────────────┬────────────┘
                             │  System Buses (Address, Data, Control)
         ┌───────────────────┼───────────────────┐
         ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌──────────────────────┐
│ Working Memory  │ │ Permanent Store │ │ Interface Controller │
│ (SRAM / DRAM)   │ │ (Disk / Flash / │ │  (bridges speed &    │
│   Volatile      │ │    EEPROM)      │ │  signal differences) │
└─────────────────┘ └─────────────────┘ └──────────┬───────────┘
                                                   ▼
                                        ┌──────────────────────┐
                                        │  I/O Devices         │
                                        │  Keyboard, Mouse,    │
                                        │  Display, Sensors    │
                                        └──────────────────────┘
```

| Part | Role | Key Technical Details |
| --- | --- | --- |
| **Microprocessor** | Brain of the system: fetches & executes instructions | Modern chips also integrate MMU (Memory Management Unit), cache, PMU, and sometimes a GPU on-chip. |
| **Temporary (working) memory** | Holds active programs and data while running (volatile) | **SRAM** uses flip-flop latches (fast, expensive → cache). **DRAM** uses transistor-capacitor cells (dense, cheaper, needs refresh → main RAM). |
| **Permanent (storage) memory** | Retains programs and files when power is off (non-volatile) | Magnetic/optical discs or solid-state memory (EEPROM, Flash). |
| **I/O devices** | Lets humans and external hardware interact with the system | Keyboard, mouse, display. **Always requires an interface controller** between the µP and each device because peripherals differ in speed, voltage, and protocol. |
| **Buses** | Data highways connecting all system components | Carry **addresses** (where), **data** (what), and **control signals** (read/write/timing). |

**Six core characteristics of microcomputers:** compact size, low power consumption, affordability, versatility, single-user focus, and connectivity.

### 1.3 Microprocessor vs. Microcontroller

| Feature | Microprocessor (µP) | Microcontroller (µC) |
| --- | --- | --- |
| **On-chip components** | CPU only; external RAM, ROM, I/O needed | CPU + RAM + ROM + I/O + timers on one chip |
| **Complexity / purpose** | High; complex, general-purpose computing | Low to medium; dedicated control tasks |
| **Power and cost** | Higher power consumption & system cost | Very low power & lower cost |
| **Typical clock speed** | GHz range | MHz range |
| **Common uses** | PCs, laptops, servers, workstations | Washing machines, TV remotes, thermostats, IoT nodes |
| **Major vendors** | Intel, AMD, Qualcomm, Apple | Microchip, STMicroelectronics, Texas Instruments (TI) |

### 1.4 Generations of Computers

Remember the progression from huge & power-hungry to a single silicon chip:

| Generation | Period | Core Technology | Key Example / Takeaway |
| --- | --- | --- | --- |
| **1st** | 1940s–50s | **Vacuum tubes** | ENIAC — massive size, slow, huge heat & power draw |
| **2nd** | 1950s–60s | **Transistors** | Smaller, faster, cheaper, and far more reliable than tubes |
| **3rd** | 1960s–70s | **Integrated Circuits (ICs)** | Multiple transistors on one chip (SSI, MSI) |
| **4th** | 1971–present | **Microprocessors (VLSI/ULSI)** | Entire CPU fabricated on a single chip |

### 1.5 Milestones & Evolution of Intel Processors

- **1958:** First integrated circuit invented independently by **Jack Kilby** (Texas Instruments) and **Robert Noyce** (Fairchild Semiconductor).
- **1965:** **Moore's Law** proposed by **Gordon Moore** (Intel co-founder): *the number of transistors on an integrated circuit doubles approximately every two years* (note: transistor **count**, not program size or memory price!).

| Chip | Year | Data Width | Must-Remember Facts |
| --- | --- | --- | --- |
| **4004** | 1971 | 4-bit | First commercial µP; **2,300 transistors**; 740 kHz; built for calculators |
| **8008** | 1972 | 8-bit | Designed for **Datapoint** as a CRT display controller |
| **8080** | 1974 | 8-bit | Powered the famous **Altair 8800** kit computer |
| **8086** | 1978 | 16-bit | **29,000 transistors**; 20-bit address bus (**1 MB**); birth of x86 |
| **8088** | 1979 | 16-bit core | Same 16-bit internal core as 8086, **8-bit external data bus**; used in original **IBM PC (1981)** to lower motherboard cost |
| **80286** | 1982 | 16-bit | ~130,000 transistors; **24-bit address bus (16 MB)**; introduced memory protection & virtual memory (protected mode) |
| **80386** | 1985 | 32-bit | Paging & **4 GB** programming model |
| **80486** | 1989 | 32-bit | **1.2 million transistors**; integrated 386 CPU + **387 math coprocessor** + **8 KB on-chip cache** |
| **Pentium III** | 1999 | 32-bit | Streaming SIMD instructions (SSE), superscalar, 9.5 million transistors |
| **Core i7** | 2008 | 64-bit | Nehalem, 45 nm, **731 million transistors**, Hyper-Threading, Turbo Boost |

**Modern trends:** Multi-core designs, 64-bit standard, ARM dominance in mobile/low-power devices, AI acceleration/optimization, and shrinking process nodes (down to ~3 nm).

### 1.6 Fabrication and Performance Factors

- Microprocessors are massive digital ICs etched onto silicon **semiconductor wafers**, containing millions to billions of **MOS transistors**.
- **CMOS (Complementary Metal-Oxide-Semiconductor)** technology uses low static power and high density, making it practical to integrate the **MMU, PMU (Power Management Unit), cache, and GPU** on the same die as the CPU core.
- **What determines speed?**
  - Performance scales roughly with **clock frequency** (cycles/second), **BUT** clock speed cannot increase forever — it is fundamentally limited by **supply voltage level** and **dissipated heat** (dynamic power rises sharply with frequency and voltage squared: $P \propto C V^2 f$).
  - Beyond raw clock speed, modern performance relies on **core count**, **parallelism**, **pipelining**, and **on-chip cache**.

### 1.7 Classification of Microprocessors

**By data bus width:**
- 4-bit: Intel 4004
- 8-bit: Intel 8085, Zilog Z80, Intel 8008/8080
- 16-bit: Intel 8086, 8088, 80286
- 32/64-bit: 80386+, modern Intel/AMD/ARM processors

**By instruction set architecture (ISA): CISC vs. RISC**

| Feature | CISC (Complex Instruction Set) | RISC (Reduced Instruction Set) |
| --- | --- | --- |
| **Instructions** | Many complex, multi-step instructions | Few simple, mostly single-cycle instructions |
| **Program size** | **Shorter** (one instruction does more; saves memory) | **Longer** (more instructions needed for same task) |
| **Hand-written assembly** | Easier for humans | Harder (relies on optimizing compilers) |
| **Hardware & pipelining** | More complex decoder & control logic | Simpler hardware; **much easier to pipeline** |
| **Examples** | **Intel x86 / 8086** | **ARM, MIPS, PowerPC** |

> **Why was the 8086 designed as CISC?** In 1978, **RAM/ROM memory was very expensive**, compilers were immature, and VLSI transistor budgets were tight — so packing more work into shorter instructions saved precious memory and fetch cycles.

---

## Chapter 2: The 8086 Microprocessor — Architecture, Pins and Bus Operation

*Sources: Lecture02_example, Lecture03_updated*

### 2.1 Essential 8086 Specs (Memorize These Numbers)

- **Word size:** 16-bit µP
- **Package:** 40-pin DIP
- **Data bus:** 16-bit (`D15–D0`, multiplexed with `AD15–AD0`)
- **Address bus:** 20-bit → $2^{20} = \mathbf{1\text{ MB}}$ physical memory (`00000H`–`FFFFFH`)
- **Instruction queue:** **6-byte FIFO** queue
- **Registers:** Fourteen 16-bit registers
- **Clock variants:** **5 MHz** (8086), **8 MHz** (8086-2), **10 MHz** (8086-1)
- **Operating modes:** **Minimum mode** (single processor) and **Maximum mode** (multiprocessor)
- **I/O address space:** 16-bit → $2^{16} = \mathbf{64\text{K}}$ I/O ports

### 2.2 Building Blocks of a Basic Microprocessor

Before diving into the 8086, recall the minimal components inside *any* microprocessor:
- **Buses:** Program, data, and address buses
- **ALU** (Arithmetic and Logic Unit)
- **Instruction Decoder** and **Address Decoder/Generator**
- **Core registers:** Program Counter (PC — next instruction address), Instruction Register (IR — current instruction), Accumulator, Flag register, I/O registers, and General-Purpose registers.
- *Instruction encoding example:* With 16 possible instructions, you need $\log_2(16) = \mathbf{4\text{ bits}}$ for the opcode. Adding an 8-bit immediate value yields a **12-bit instruction** (`4 + 8 = 12`).

### 2.3 Internal Architecture: BIU vs. EU

The 8086 splits work cleanly into **two parallel units** to achieve **pipelining**:

```text
┌───────────────────────────── 8086 MICROPROCESSOR ──────────────────────────────┐
│                                                                                │
│   ┌───────────────────────────┐        ┌───────────────────────────────────┐   │
│   │  Bus Interface Unit (BIU) │        │        Execution Unit (EU)        │   │
│   │                           │        │                                   │   │
│   │  Segment Registers:       │        │  General-Purpose: AX, BX, CX, DX  │   │
│   │    CS, DS, SS, ES         │        │  Pointers/Index:  SP, BP, SI, DI  │   │
│   │  Instruction Pointer: IP  │        │                                   │   │
│   │  Address Adder (Σ)        │        │  16-bit ALU                       │   │
│   │    (Seg × 10H + Offset)   │        │  Flag Register (16-bit)           │   │
│   │                           │        │  Control Circuitry & Decoder      │   │
│   │  ┌─────────────────────┐  │        │                                   │   │
│   │  │ 6-Byte FIFO Queue   │──┼───────▶│  Decodes & executes instructions  │   │
│   │  └─────────────────────┘  │        │  (NO direct contact with buses!)  │   │
│   └─────────────┬─────────────┘        └───────────────────────────────────┘   │
└─────────────────┼──────────────────────────────────────────────────────────────┘
                  ▼
     External Address / Data / Control Buses
```

- **BIU (Bus Interface Unit):** The *only* unit connected to the external buses. It calculates 20-bit physical addresses via the adder (`Σ`), fetches instruction bytes into the **6-byte FIFO queue**, and performs all memory and I/O reads/writes on behalf of the EU.
- **EU (Execution Unit):** Has **no direct connection to the system bus**. It pulls instructions from the queue, decodes them, runs operations through the 16-bit ALU, updates flags, and asks the BIU whenever it needs memory or I/O data.

**How pipelining works in the 8086:**
While the EU is busy decoding or executing an instruction that doesn't need the bus, the BIU pre-fetches up to **6 bytes** of upcoming instructions into its FIFO queue. Fetching the next instruction while executing the current one is **pipelining** — reducing idle CPU time dramatically.

**When is the instruction queue refilled?**
1. Start-up / reset
2. Queue becomes empty
3. Normal pre-fetch (whenever room opens and the bus is free)
4. **Jumps, branches, calls, and returns** (old pre-fetched bytes belong to the wrong path, so they are **discarded** and fetching restarts at the new target!)
5. **Interrupts / exceptions**

### 2.4 All 14 Registers of the 8086

| Register | Group | Full Name | Primary Role | Split into 8-bit? |
| --- | --- | --- | --- | --- |
| **AX** | EU General | Accumulator | Arithmetic/logic, string ops, **all I/O data** passes through AX/AL | Yes (`AH:AL`) |
| **BX** | EU General | Base | Holds an offset address for data memory access | Yes (`BH:BL`) |
| **CX** | EU General | Count | Automatic counter for `LOOP`, `REP`, shifts/rotates | Yes (`CH:CL`) |
| **DX** | EU General | Data | 16-bit **I/O port address** pointer; high word in 32-bit `MUL`/`DIV` | Yes (`DH:DL`) |
| **SP** | EU Pointer | Stack Pointer | Offset of top of stack in `SS`; auto-updated by `PUSH`/`POP` | No |
| **BP** | EU Pointer | Base Pointer | Indirect access to parameters/data inside the **stack segment** | No |
| **SI** | EU Index | Source Index | Source offset, especially for string instructions | No |
| **DI** | EU Index | Destination Index | Destination offset, especially for string instructions | No |
| **IP** | BIU | Instruction Pointer | Offset of the **next instruction byte** in `CS` | No |
| **CS** | BIU Segment | Code Segment | Upper 16 bits of start of code segment | No |
| **DS** | BIU Segment | Data Segment | Upper 16 bits of start of data segment | No |
| **SS** | BIU Segment | Stack Segment | Upper 16 bits of start of stack segment | No |
| **ES** | BIU Segment | Extra Segment | Upper 16 bits of alternate data / string destination segment | No |
| **FLAGS** | EU Status | Flag Register | 6 status flags + 3 control flags (9 active bits of 16) | No |

### 2.5 Flag Register (Bit Map & Worked Examples)

```text
Bit:  15 14 13 12 | 11 | 10 |  9 |  8 |  7 |  6 |  5 |  4 |  3 |  2 |  1 |  0
       x  x  x  x | OF | DF | IF | TF | SF | ZF |  x | AF |  x | PF |  x | CF
```

**Status Flags (updated automatically by ALU operations):**

| Flag | Bit | Set to `1` when... | Common Exam Clue |
| --- | --- | --- | --- |
| **CF** (Carry) | 0 | Unsigned carry out of MSB (add) or borrow into MSB (sub) | Think **unsigned** overflow |
| **PF** (Parity) | 2 | **Low byte (bits 7–0)** has an **even** number of `1`s | Zero `1`s (`00H`) counts as **even** → `PF = 1`! |
| **AF** (Auxiliary) | 4 | Carry/borrow between **bit 3 and bit 4** (low nibble → high nibble) | Used for BCD adjustments (`DAA`, `AAA`) |
| **ZF** (Zero) | 6 | Entire result is zero | Used by `JE`/`JZ` and `JNE`/`JNZ` |
| **SF** (Sign) | 7 | Result's MSB is `1` (negative in 2's complement) | Literally copies the MSB |
| **OF** (Overflow) | 11 | **Signed** result cannot fit in destination width | Pos + Pos = Neg, or Neg + Neg = Pos |

**Control Flags (set/cleared by software instructions):**

| Flag | Bit | `0` Means | `1` Means | Instructions |
| --- | --- | --- | --- | --- |
| **TF** (Trap) | 8 | Normal execution | **Single-step** debugging mode | (via stack/`POPF`) |
| **IF** (Interrupt) | 9 | Maskable `INTR` disabled | Maskable **`INTR` enabled** | `CLI` (`0`), `STI` (`1`) |
| **DF** (Direction) | 10 | Strings go **low → high** (auto-increment) | Strings go **high → low** (auto-decrement) | `CLD` (`0`), `STD` (`1`) |

#### Worked Flag Calculations (Step-by-Step)

1. **8-bit addition: `E8H + 39H`**
   - Binary: `1110 1000` (`E8H`) + `0011 1001` (`39H`) = `1 0010 0001` → **Result = `21H`**, carry out `= 1`.
   - `CF = 1` (carry out of bit 7)
   - `AF = 1` (low nibbles: `8 + 9 = 17 = 11H` → carries out of bit 3!)
   - `ZF = 0` (`21H ≠ 0`)
   - `SF = 0` (MSB of `21H` is `0`)
   - `PF = 1` (`21H = 0010 0001` has **two** `1`s → even!)
   - `OF = 0` (`E8H` is `-24` signed, `39H` is `+57`, result is `+33`, which fits in signed byte!)
   - > **Slide Error Note:** Lecture02 states `AF = 0` for `E8H + 39H`. That is **incorrect** — `8 + 9 = 17` produces a carry from bit 3 to bit 4, so **`AF = 1`**.

2. **16-bit addition: `FFFFH + 0001H`**
   - Result = `0000H`, carry out `= 1`.
   - `CF = 1` (carry out of bit 15)
   - `ZF = 1` (result is `0000H`)
   - `AF = 1` (low nibbles: `FH + 1H = 10H`, carry from bit 3 to bit 4)
   - `PF = 1` (low byte `00H` has **0** ones, and 0 is even!)
   - `SF = 0` (MSB is `0`)
   - `OF = 0` (`-1 + 1 = 0`, valid signed result)

3. **8-bit addition: `7FH + 01H`** (appears in the Final Exam!)
   - `7FH` (`+127` signed) + `01H` (`+1`) = `80H` (`1000 0000`).
   - `CF = 0` (no carry out of bit 7)
   - `AF = 1` (`F + 1 = 10H`, carry out of bit 3)
   - `ZF = 0` (`80H ≠ 0`)
   - `SF = 1` (MSB is `1`)
   - `PF = 0` (`80H` has **one** `1` → odd!)
   - `OF = 1` (positive + positive gave a negative MSB `-128`!)

### 2.6 Memory Segmentation & Physical Address Formula

Because registers are **16-bit** (`0000H`–`FFFFH` = **64 KB**) but the address bus is **20-bit** (**1 MB**), the 8086 writes a **logical address** as `Segment : Offset`.

$$\text{Physical Address} = (\text{Segment} \times 10\text{H}) + \text{Offset}$$

> **Shortcut:** Multiply by `10H` = shift left 4 bits = **append one hex `0` to the segment**, then add the offset.

- Each segment holds up to **64 KB**.
- **Four segments** are active simultaneously: Code (`CS`), Data (`DS`), Stack (`SS`), Extra (`ES`).
- Segments must start on **16-byte boundaries** (paragraph boundaries, since the lowest hex digit is always `0`).
- Segments **may overlap** (handy for tiny programs that don't need 4 × 64 KB).
- **Main benefit:** Programs become **relocatable** — moving a program only changes its segment base, not internal offsets!

| Logical Address (`Seg : Offset`) | Calculation (`Seg × 10H + Offset`) | 20-bit Physical Address |
| --- | --- | --- |
| `1005H : 5555H` | `10050H + 5555H` | **`155A5H`** |
| `CS:IP = 348AH : 4214H` | `348A0H + 4214H` | **`38AB4H`** |
| `SS:SP = 5000H : FFE0H` | `50000H + FFE0H` | **`5FFE0H`** |
| `CS:IP = 1111H : 6721H` *(ex.)* | `11110H + 6721H` | **`17831H`** |
| `DS:BX = 1678H : 7865H` *(ex.)* | `16780H + 7865H` | **`1DFE5H`** |
| `ES:DI = 1298H : 1235H` *(ex.)* | `12980H + 1235H` | **`13BB5H`** |
| `SS:BP = 6789H : 7821H` *(ex.)* | `67890H + 7821H` | **`6F0B1H`** |

**Default Segment : Offset Pairs**
- `CS` ↔ `IP` (instruction fetch)
- `DS` ↔ `BX`, `SI`, `DI` (data access)
- `SS` ↔ `SP`, **`BP`** (stack access)
- `ES` ↔ `DI` (destination for string instructions)

> **Slide Note:** Lecture02 lists `BP` under `DS`. On the real 8086 hardware, **`BP` defaults to `SS`**; using `DS` with `BP` requires an explicit segment override (`DS:[BP]`).

**Real Mode vs. Protected Mode**
- **Real mode:** Only the first 1 MB is addressable via `(seg × 10H) + offset`. It is the **only mode** of the 8086.
- **Protected mode (80286 and later):** The segment register holds a **selector** pointing to a **descriptor** entry that defines base address, limit/length, and access permissions.

### 2.7 Pins, Signals & Status Decoding

*(An overbar / active-low signal means logic `0` activates it.)*

| Pin | Meaning / Exam Clue |
| --- | --- |
| **`AD15–AD0`** | **Multiplexed** address/data bus: carries address in `T1`, data in `T2–T4`. |
| **`A19/S6 – A16/S3`** | Top 4 address bits in `T1`, then status: `S6 = 0` always, `S5 = IF`, `S4 S3` = active segment. |
| **`BHE/S7`** | Active low when transferring the **high byte (`D15–D8`, odd bank)**. |
| **`RD`** | Active low during a memory or I/O read. |
| **`READY`** | Input from slow memory/I/O. If low (not ready), CPU inserts **`Tw` wait states**. |
| **`INTR`** | **Maskable** interrupt, **level-triggered**, sampled in last clock of each instruction (disabled by `CLI`). |
| **`NMI`** | **Non-maskable** interrupt, **edge-triggered** (low → high), always **type 2** (cannot be masked by `IF`). |
| **`TEST`** | Active-low input checked by `WAIT`: low = continue, high = stay idle. |
| **`RESET`** | Halts CPU and restarts execution at physical address **`FFFF0H`**. |
| **`CLK`** | System timing clock (**33% duty cycle**). |
| **`MN/MX`** | **High (`1`) = Minimum mode** (single processor). **Low (`0`) = Maximum mode** (multiprocessor). |

**Minimum Mode Only vs. Maximum Mode Only**

| Minimum Mode (`MN/MX = 1`) | Maximum Mode (`MN/MX = 0`) |
| --- | --- |
| **`ALE`** — Address Latch Enable (latches address off `AD15–AD0`) | **`S2 S1 S0`** — Encodes current bus cycle type for 8288 bus controller |
| **`DEN`** — Data Enable (turns on external data transceivers) | **`QS1, QS0`** — Queue status |
| **`DT/R`** — Data Transmit/Receive (direction: `1`=write, `0`=read) | **`LOCK`** — Prevents other bus masters from grabbing the bus |
| **`M/IO`**, **`WR`**, **`INTA`** | **`RQ/GT0`, `RQ/GT1`** — Bidirectional bus request/grant |
| **`HOLD` / `HLDA`** — DMA/other master requests & gets bus | |

**Key Decoding Tables**

| `S4 S3` | Segment | | `BHE A0` | Transfer Type | | `QS1 QS0` | Queue Status |
| :---: | --- | --- | :---: | --- | --- | :---: | --- |
| `0 0` | Extra (ES) | | `0 0` | **Whole 16-bit word** | | `0 0` | No operation |
| `0 1` | Stack (SS) | | `0 1` | **High byte (odd addr)** | | `0 1` | First opcode byte |
| `1 0` | Code (CS) or none | | `1 0` | **Low byte (even addr)** | | `1 0` | Empty queue |
| `1 1` | Data (DS) | | `1 1` | None (idle) | | `1 1` | Subsequent byte |

**`S2 S1 S0` (Maximum mode bus cycle status):**
`000` = interrupt acknowledge · `001` = read I/O · `010` = write I/O · `011` = halt · `100` = code access · `101` = read memory · `110` = write memory · `111` = passive.

### 2.8 Memory Organization & Bus Cycle Timing

- Physically, the 8086's 1 MB space is split into **two 512 KB banks**:
  - **Even bank** → connected to **`D7–D0`**, enabled by **`A0 = 0`**
  - **Odd bank** → connected to **`D15–D8`**, enabled by **`BHE = 0`**
- **Reserved Memory Regions:**
  - **`00000H–003FFH`** (first 1 KB): **Interrupt Vector Table (IVT)**
  - **`FFFF0H–FFFFFH`** (top 16 bytes): **Reset / Start-up vector** → always place **EPROM / non-volatile ROM** at the top of memory!
- **Bus Cycle (minimum 4 clock states):**
  `T1` (address placed on bus + `ALE` active) → `T2` (bus floats / turns around for reads) → `T3` → *(optional **`Tw`** wait states inserted here if `READY = 0`)* → `T4` (data transfer completes).

### 2.9 I/O Addressing & Special Activities

- **Isolated I/O:** Up to **16-bit I/O port addresses** ($2^{16} = \mathbf{64\text{K ports}}$), pointed to by **`DX`** for indirect I/O instructions.
- **Memory-mapped I/O:** Devices share the normal memory address space and use regular memory instructions.
- **`RESET` state:** `CS = F000H`, `IP = FFF0H`, all other registers `0000H` → execution begins at `F0000H + FFF0H = FFFF0H`.
  - *(Some textbooks write `CS = FFFFH, IP = 0000H`, which produces the exact same physical address `FFFF0H`.)*
- **`HLT`:** Enters halt state (min mode issues `ALE` with no control signal; max mode puts `011` on `S2 S1 S0`).
- **`WAIT`:** Stalls CPU until active-low **`TEST`** pin goes low — used to synchronize with external hardware (such as the 8087 math coprocessor).
- > **Slide Typo Note:** Lecture03 says the I/O address appears on *"A0 to A5"*. For a 16-bit I/O port address, it should be **`A0` to `A15`**.

---

## Chapter 3: Programming the 8086 in Assembly Language

*Source: Lecture04*

### 3.1 Three Language Levels

| Level | Description | Translator | Mapping to Machine Code |
| --- | --- | --- | --- |
| **Machine language** | Raw binary codes executed directly by CPU | None | 1:1 (is machine code) |
| **Assembly language** | 2–4 letter human-readable **mnemonics** (`MOV`, `SUB`, `XOR`) | **Assembler** | ~1:1 per instruction |
| **High-level language** | English-like languages (C, C++, Java, BASIC) | **Compiler / Interpreter** | 1 statement → **many** machine instructions |

### 3.2 All 8 Data Addressing Modes

> **Quick Recognition Rule:**
> - **No brackets + number** → Immediate
> - **No brackets + register** → Register
> - **Brackets + number only** → Direct
> - **Brackets + one register (`[BX]`, `[SI]`, `[DI]`)** → Register indirect / Indexed
> - **One register + displacement (`50H[BX]`)** → Register relative
> - **Two registers (`[BX][SI]`)** → Based indexed
> - **Two registers + displacement (`50H[BX][SI]`)** → Relative based indexed

| # | Mode | Example | Physical Address Formula |
| --- | --- | --- | --- |
| 1 | **Immediate** | `MOV AX, 0005H` | Data is inside the instruction itself (no memory read) |
| 2 | **Direct** | `MOV AX, [5000H]` | `DS × 10H + 5000H` |
| 3 | **Register** | `MOV BX, AX` | Inside register (no memory access; any register except `IP`) |
| 4 | **Register indirect** | `MOV AX, [BX]` | `DS × 10H + BX` (also `[SI]`, `[DI]`) |
| 5 | **Indexed** | `MOV AX, [SI]` | `DS × 10H + SI` (special case of register indirect) |
| 6 | **Register relative** | `MOV AX, 50H[BX]` | `DS × 10H + BX + 50H` |
| 7 | **Based indexed** | `MOV AX, [BX][SI]` | `DS × 10H + BX + SI` |
| 8 | **Relative based indexed** | `MOV AX, 50H[BX][SI]` | `DS × 10H + BX + SI + 50H` |

**Worked Example:** Given `DS = 2000H`, `BX = 1000H`, `SI = 0200H`, what physical address does `MOV AX, 50H[BX][SI]` access?
$$\text{PA} = (2000\text{H} \times 10\text{H}) + 1000\text{H} + 0200\text{H} + 50\text{H} = 20000\text{H} + 1250\text{H} = \mathbf{21250\text{H}}$$

### 3.3 All 4 Control Transfer Addressing Modes

- **Intrasegment (NEAR):** Target is in the **same** code segment → **only `IP` changes**.
- **Intersegment (FAR):** Target is in a **different** code segment → **both `CS` and `IP` change**.

| Mode | Example | How Target Is Specified |
| --- | --- | --- |
| **Intrasegment direct** | `JMP d` | Signed displacement relative to `IP`: **8-bit (`-128` to `+127`)** = short jump; **16-bit (`-32768` to `+32767`)** = long/near jump |
| **Intrasegment indirect** | `JMP BX`, `JMP [BX]` | New `IP` comes from a register or memory word |
| **Intersegment direct** | `CALL SINE_CALC` | Both new `CS` and `IP` are encoded directly inside the instruction |
| **Intersegment indirect** | `CALL [BX]` | New `IP` and `CS` come from 4 consecutive memory bytes |

> **Slide Error Note:** Lecture04 claims `CS` is stored in `[BX],[BX+1]` and `IP` in `[BX+2],[BX+3]`. On the **real 8086** (little-endian), **`IP` comes first (`[BX]`, `[BX+1]`) and `CS` comes second (`[BX+2]`, `[BX+3]`)**. Double-check with your instructor if an exam strictly mirrors the slide.

### 3.4 The Six Instruction Set Groups

#### Group 1 — Data Transfer
- `MOV`, `XCHG`: Copy; swap two operands
- `PUSH`, `POP`: Store/retrieve a **word** at top of stack (`SS:SP`)
- `XLAT`: Table lookup — replaces `AL` with `[BX + AL]`
- `IN`, `OUT`: Transfer between I/O port and `AL`/`AX`
- `LEA`, `LDS`, `LES`: Load **effective address (offset)**; load register + `DS`; load register + `ES`
- `LAHF`, `SAHF`, `PUSHF`, `POPF`: Move flags to/from `AH` or stack

#### Group 2 — Arithmetic
- `ADD`, `ADC`, `INC`: Add; add with carry; add 1
- `SUB`, `SBB`, `DEC`, `NEG`: Subtract; subtract with borrow; subtract 1; **2's complement** (`NEG 0FH = F1H`)
- `CMP`: Subtracts and sets **flags only** (operands unchanged!)
- `MUL` / `IMUL`, `DIV` / `IDIV`: **Unsigned** vs. **Signed** multiply/divide
- `AAA`, `AAS`, `AAM`, **`AAD`**: ASCII adjust (**`AAD` goes BEFORE division**; the other three go AFTER the operation)
- `DAA`, `DAS`: Decimal (BCD) adjust after add/subtract
- `CBW`, `CWD`: Sign-extend `AL → AX` (byte to word); `AX → DX:AX` (word to double word)

#### Group 3 — Bit Manipulation
- `NOT`, `AND`, `OR`, `XOR`: Bitwise logic (`XOR AX, AX` is a classic trick to clear `AX` to `0`)
- `TEST`: `AND` that updates **flags only** (operands unchanged!)
- `SHL`/`SAL`, `SHR`: Shift left/right filling vacated bit with `0` (unsigned `×2` / `÷2` per step)
- `SAR`: **Arithmetic** shift right — copies old **MSB** to preserve sign!
- `ROL`, `ROR`: Rotate bits around the operand (exiting bit wraps around AND copies to `CF`)
- `RCL`, `RCR`: Rotate **through** the Carry Flag (`CF`)

#### Group 4 — String Instructions
- `MOVS`, **`CMPS`** *(slide spells it `COMPS` — real mnemonic is `CMPS`)*: Copy / compare strings
- `SCAS`: Compare string element against `AL`/`AX`
- `LODS`, `STOS`: Load string element into `AL`/`AX`; store `AL`/`AX` into string
- `REP`: Repeat while `CX ≠ 0`
- `REPE`/`REPZ`, `REPNE`/`REPNZ`: Repeat while equal (`ZF = 1`) / not equal (`ZF = 0`) AND `CX ≠ 0`

#### Group 5 — Program Execution Transfer
- `CALL`, `RET`, `JMP`: `CALL` **pushes return address** onto the stack; `JMP` does **not**.
- **Unsigned jumps:** `JA`, `JAE`, `JB`, `JBE` (**A**bove / **B**elow)
- **Signed jumps:** `JG`, `JGE`, `JL`, `JLE` (**G**reater / **L**ess)
- **Flag jumps:** `JE`/`JZ`, `JNE`/`JNZ`, `JC`, `JNC`, `JS`, `JNS`, `JO`, `JNO`, `JP`, `JNP`
- `LOOP`, `LOOPE`, `LOOPNE`, `JCXZ`: `LOOP` decrements `CX` and jumps if `CX ≠ 0`; `JCXZ` jumps if `CX = 0`
- `INT`, `INTO`, `IRET`: Software interrupt; interrupt on overflow (`OF = 1`); return from interrupt (restores **flags, CS, IP**)

#### Group 6 — Processor Control
- Carry flag: `STC` (set), `CLC` (clear), `CMC` (complement)
- Direction flag: `STD` (set → high to low), `CLD` (clear → low to high)
- Interrupt flag: `STI` (enable `INTR`), `CLI` (disable `INTR`)
- Execution control: `HLT`, `WAIT`, `ESC`, `LOCK`, `NOP`

### 3.5 Short Traced Examples

| Code | Final Result & Why |
| --- | --- |
| `MOV AL, 67H`<br>`AND AL, 78H` | `0110 0111 & 0111 1000 = 0110 0000` → **`AL = 60H`**, `CF=0, ZF=0, SF=0, PF=1` (two `1`s) |
| `MOV AX, 257DH`<br>`ADD AX, 32A1H` | **`AX = 581EH`** |
| `MOV AL, 05H`<br>`SHL AL, 1` | **`AL = 0AH`** (`5 × 2 = 10`) |
| `MOV AL, 85H`<br>`ROL AL, 1` | `1000 0101` rotated left → `0000 1011` → **`AL = 0BH, CF = 1`** |
| `MOV AL, 85H`<br>`SHR AL, 1` | `1000 0101` shifted right (0 into MSB) → `0100 0010` → **`AL = 42H, CF = 1`** |
| `MOV AL, 0FH`<br>`NEG AL` | `~0FH + 1 = F0H + 1` → **`AL = F1H`** (2's complement) |

> **Slide Note:** Lecture02's "Simple Program" exercises use `LDA`, `STA`, and `DAD`, which are **8085** instructions. On the 8086 use `MOV AL, [addr]`, `MOV [addr], AL`, and `ADD`.

---

## Chapter 4: Assembler Directives, Procedures, Macros and Interrupts

> **Note:** Chapter 4 slides were not in the original folder. This section covers the standard 8086 topics referenced in Lecture04's outline. Compare against your class notes.

### 4.1 Common Assembler Directives

An **assembler directive** is a command **to the assembler**, *not* the CPU — it generates **no executable machine code**.

| Directive | Purpose | Example |
| --- | --- | --- |
| `DB`, `DW`, `DD` | Reserve/define **B**yte (1 B), **W**ord (2 B), **D**ouble word (4 B) | `NUM DW 1234H` |
| `EQU` | Give a symbolic name to a constant (uses no RAM) | `COUNT EQU 10` |
| `SEGMENT` / `ENDS` | Mark start and end of a memory segment | `DATA SEGMENT ... DATA ENDS` |
| `ASSUME` | Tells assembler which segment register maps to each segment (does **not** load `DS`!) | `ASSUME CS:CODE, DS:DATA` |
| `PROC` / `ENDP` | Mark start and end of a procedure | `SUM PROC NEAR ... SUM ENDP` |
| `MACRO` / `ENDM` | Mark start and end of a macro | `SAVE MACRO ... ENDM` |
| `OFFSET` | Returns the offset address of a variable | `MOV SI, OFFSET LIST` |
| `PTR` | Disambiguates operand size in memory | `INC BYTE PTR [BX]` |
| `DUP` | Repeats data allocation | `BUF DB 10 DUP(0)` → 10 bytes |

### 4.2 Classic Loop Example: Sum 5 Bytes

```asm
MOV CX, 5           ; loop counter = 5 iterations
MOV SI, OFFSET LIST ; point SI at start of array
MOV AL, 0           ; initialize sum accumulator
NEXT:
  ADD AL, [SI]      ; add current byte to AL
  INC SI            ; advance to next byte
  LOOP NEXT         ; CX = CX - 1; jump to NEXT if CX != 0
```

### 4.3 Procedures vs. Macros

| Feature | Procedure | Macro |
| --- | --- | --- |
| **Invoked by** | `CALL` and returns with `RET` | Writing the macro's name |
| **Code copies in memory** | Stored **once** | **Copied inline** at every use |
| **Speed** | Slightly slower (`CALL`/`RET` overhead) | **Faster** (no jump/stack overhead) |
| **Program size** | **Saves memory** (best for long repeated blocks) | Larger executable |

- **NEAR call:** Same code segment → pushes **`IP` only**.
- **FAR call:** Different code segment → pushes **`CS` and `IP`**.

### 4.4 Interrupts & Interrupt Vector Table (IVT)

- The 8086 supports **256 interrupt types** (`0` to `255`).
- The **IVT** sits at **`00000H–003FFH`** (`256 × 4 bytes = 1024 bytes = 1 KB`).
- Each 4-byte entry stores **`IP` first (2 bytes), then `CS` (2 bytes)**.
- **Vector address formula:** `Address = 4 × n`
  - Example: `INT 21H` → `4 × 21H = 00084H`.
  - Example: `NMI` (Type 2) → `4 × 2 = 00008H`.
- **When an interrupt occurs:** The 8086 automatically **pushes `FLAGS`, `CS`, and `IP`**, then **clears `IF` and `TF`**.
- An Interrupt Service Routine (ISR) **must end with `IRET`** (not `RET`), because `IRET` restores **`FLAGS`** in addition to `CS:IP`.
- **Dedicated Types 0–4:**
  - Type `0`: Divide error
  - Type `1`: Single step (trap)
  - Type `2`: **NMI** (non-maskable interrupt)
  - Type `3`: Breakpoint
  - Type `4`: Overflow (`INTO`)

---

## Chapter 5: Interfacing Fundamentals

*Source: Chapter 5 and 6 slides*

### 5.1 What Is an Interface?

An **interface** is a point of interaction between systems, components, or entities that lets them exchange information despite differences in hardware, voltage, timing, or software.

- **Physical (hardware) interfaces:** Cables, connectors, ports — USB, HDMI, Ethernet.
- **Software interfaces:** Rules and abstractions — APIs, protocols, GUI, CLI.
- **Memory interfacing** connects the µP to memory chips; **I/O interfacing** connects it to input/output peripherals (like a keyboard or display).
- **Five core interface components:** physical connectors, communication protocols (rules/formats), microcontrollers/processors, logic & control components, and user interface components (displays, buttons, indicators).

### 5.2 Data Transfer Schemes

| Scheme | How It Works | Strengths / Trade-offs | Common Examples |
| --- | --- | --- | --- |
| **Serial** | **1 bit at a time** over a single data line | Few wires, simple, ideal for **long distances** | UART, SPI, I2C, RS-232, RS-485 |
| **Parallel** | **Many bits simultaneously** across multiple lines | **High speed** over **short distances**, bulky/noisy if long | Memory bus, Parallel ATA |
| **Synchronous** | Sender and receiver share a **clock signal** | Higher data rates, fewer timing errors | **SPI, I2C** |
| **Asynchronous** | No shared clock; **start and stop bits** frame each byte | Simple wiring; slight overhead from framing bits | **UART** |

**Additional CPU–Device Coordination Schemes:**
- **Interrupt-driven I/O:** The peripheral signals the CPU via an interrupt only when ready — avoids wasteful polling loops.
- **DMA (Direct Memory Access):** A dedicated DMA controller transfers data **directly between a device and memory** without the CPU copying each byte.
- **Pipelined transfer:** Multiple transfer stages overlap in time for higher throughput.

---

## Chapter 6: Memory Devices and Interfacing

*Source: Chapter 5 and 6 slides*

### 6.1 Memory Types Comparison

- **Program memory** (boot/firmware) must be **non-volatile** so it survives power loss.
- **Data memory** may be volatile or non-volatile.

| Type | Volatile? | Writable? | Erase Granularity | Typical Use / Notes |
| --- | :---: | :---: | :---: | --- |
| **SRAM** | Yes | Yes | Byte | Flip-flops; **~4× faster than DRAM**, costly → **Cache** |
| **DRAM** | Yes | Yes | Byte | Transistor + capacitor; cheaper/denser → **Main RAM** |
| **Masked ROM** | No | No | n/a | Hardwired permanently at the factory |
| **PROM** | No | Once | n/a | One-time programmable (OTP) |
| **EPROM** | No | With programmer | **Entire chip** | Erased via **ultraviolet (UV) light** window |
| **EEPROM** | No | Yes | **Byte** | Electrically erasable; flexible but pricier |
| **Flash** | No | Yes | **Sector / block** | High density, low cost, electrically erased |
| **NVRAM** | No | Yes | Byte | Usually **SRAM + battery backup** |

**Standard Memory Chip Pins:**
- Address lines (`A0–An`)
- Data lines
- Chip Select / Chip Enable (`CS` / `CE`) — driven by the **address decoder**
- Control pins: **`OE`** (Output Enable) for ROM; **`WE`** (Write Enable) and **`RE`** (Read Enable) for RAM

### 6.2 Address Line Math & Decoding

- **Address lines required for capacity $N$:** $n = \log_2 N$
- **High lines remaining for 8086 decoding:** $\text{Decoding lines} = 20 - n$

| Capacity | Address Lines ($n$) | Lines Left for 8086 (`20 − n`) |
| :---: | :---: | :---: |
| 1K | 10 | 10 |
| **2K** | **11** *(slide typo: "911")* | 9 |
| **4K** | **12** | 8 |
| **8K** | **13** | 7 |
| **16K** | **14** | 6 |
| **32K** | **15** | 5 |
| **64K** | **16** | 4 |
| **1M** | **20** | 0 |

### 6.3 8086 Memory Interfacing Steps & 74LS138 Decoder

1. Arrange byte-wide chips in pairs: **even bank (`D7–D0`)** and **odd bank (`D15–D8`)** to form a **16-bit data bus**.
2. Connect shared address lines (`A1–An`), `RD`, and `WR` to the memory chips.
3. Use remaining high address lines plus **`BHE`** and **`A0`** to decode chip selects (`CS`).
4. Keep the address map contiguous — and **always map EPROM to end at `FFFFFH`** so it holds the reset address **`FFFF0H`**.

**74LS138 (3-to-8 Decoder):**
- 3 select inputs → 8 **active-low** outputs (`Y0–Y7`).
- Enabled **only when**: `G1 = 1` AND **`G2A = 0`** AND **`G2B = 0`**.

#### Solved Interfacing Example: Two `4K×8` EPROMs + Two `4K×8` RAMs
- Each pair forms **8 KB × 16-bit word-accessible** memory (`8 KB = 2000H` bytes → **13 lines**, `A0–A12`).
- **EPROM** must cover `FFFF0H` → ends at `FFFFFH`:
  - Start = `FFFFFH − 2000H + 1 = FE000H` → Range: **`FE000H–FFFFFH`**
- **RAM** placed immediately below EPROM:
  - Range: **`FC000H–FDFFFH`**
- Compare `A13` in binary:
  - `FE000H`: `1111 1110 0000 0000 0000` → **`A13 = 1` → EPROM**
  - `FC000H`: `1111 1100 0000 0000 0000` → **`A13 = 0` → RAM**

---

## Quick Review Cheat Sheet (Last-Day Revision)

- **Ch. 1:** µP = CPU only · µC = CPU+RAM+ROM+I/O+timers on 1 chip · Microcomputer = complete system. Generations: Vacuum tubes → Transistors → ICs → Microprocessors. Moore's Law (1965): transistor count doubles ~every 2 yrs. `4004` (4-bit, 1971, 2,300) → `8086` (16-bit, 29,000, 1 MB) → `8088` (8-bit ext bus, IBM PC) → `80286` (24-bit, 16 MB) → `80386` (32-bit, 4 GB) → `80486` (387 + 8K cache). CISC = short programs (x86); RISC = simple/single-cycle/easy pipeline (ARM, MIPS).
- **Ch. 2:** 16-bit data, 20-bit addr = 1 MB, 40 pins, 14 regs, 6-byte FIFO queue, 64K I/O ports (`DX`). BIU fetches & runs buses; EU executes. `PA = Seg×10H + Offset`. Default pairs: `CS:IP`, `SS:SP`, `SS:BP`, `DS:BX/SI/DI`, `ES:DI`. Flags: `CF PF AF ZF SF OF` (status) + `DF IF TF` (control). `BHE A0`: `00`=word, `01`=odd, `10`=even, `11`=none. `MN/MX`: `1`=min, `0`=max. `INTR`=maskable/level; `NMI`=non-maskable/edge/type 2. `Tw` goes between `T3` and `T4`. Reset = `CS:IP = F000H:FFF0H → FFFF0H`. IVT = `00000H–003FFH`.
- **Ch. 3:** Machine → Assembly (Assembler) → HLL (Compiler). 8 data modes, 4 control transfer modes. Short jump: `-128` to `+127`. **Easily confused pairs:**
  - `CMP` = `SUB` (flags only) vs. `TEST` = `AND` (flags only)
  - `MUL`/`DIV` (unsigned) vs. `IMUL`/`IDIV` (signed)
  - `JA`/`JB` (unsigned) vs. `JG`/`JL` (signed)
  - `SHR` (fills `0`) vs. `SAR` (keeps sign bit)
  - `ROL`/`ROR` (operand only) vs. `RCL`/`RCR` (through `CF`)
  - `CALL` (saves return addr) vs. `JMP` (doesn't) · `RET` (proc) vs. `IRET` (ISR, restores flags!)
  - `AAD` (**before** division) vs. `AAA`, `AAS`, `AAM` (after)
  - `LEA` (loads offset) vs. `MOV` (loads contents)
  - `CLD` (`DF=0`, up) vs. `STD` (`DF=1`, down) · `CLI`/`STI` (disable/enable `INTR`)
- **Ch. 4:** Directives (`DB`, `DW`, `DD`, `EQU`, `SEGMENT`, `ASSUME`, `PROC`, `MACRO`, `OFFSET`, `PTR`, `DUP`) aren't executed by CPU. Proc stored once; Macro copied inline. IVT: 256 × 4 bytes = 1 KB, `INT n` at `4 × n`.
- **Ch. 5:** Serial (1 line, long distance) vs. Parallel (many lines, short/fast). Sync (clock: SPI, I2C) vs. Async (start/stop bits: UART). DMA bypasses CPU per-byte copies.
- **Ch. 6:** SRAM fast (cache), DRAM cheap (RAM), EPROM = UV whole-chip, EEPROM = electrical byte, Flash = electrical sector, NVRAM = SRAM + battery. `n = log2 N`. Even bank `A0=0`, odd bank `BHE=0`. `74LS138` active-low 3-to-8 (`G1=1, G2A=G2B=0`). EPROM at top (`FFFFFH`).
