# Final Exam: Chapters 1 to 6

50 questions: 10 true or false, 30 choice, 10 define. 40 questions (80%) are from Chapters 1 to 4. The answer key with explanations is at the end.

## Part I: True or False

**1.** Two 8086 segments may overlap in memory.

**2.** SPI and I2C are synchronous because they use a clock signal.

**3.** The Execution Unit is connected directly to the system bus.

**4.** TEST AL, 01H changes the value in AL.

**5.** INTR can be disabled by clearing the interrupt flag.

**6.** Flash memory loses its data when power is switched off.

**7.** A microprocessor contains RAM, ROM and I/O ports on the same chip.

**8.** SAR keeps the sign of a signed number.

**9.** The instruction MOV BX, AX accesses main memory for its data.

**10.** RISC programs usually need more instructions than CISC programs for the same task.

## Part II: Choose the correct answer

**11. When does REPNE SCASB stop?**

- A) When DF = 1
- B) Only when CX = 0
- C) After exactly one comparison
- D) When CX = 0 or a match is found

**12. Which register is the default segment for an offset in BP?**

- A) CS
- B) SS
- C) DS
- D) ES

**13. Which component of an interface consists of cables and ports?**

- A) User interface components
- B) Protocols
- C) Physical connectors
- D) Logic components

**14. How many I/O port addresses can the 8086 use, and which register can point to them?**

- A) 64K, using DX
- B) 1M, using DX
- C) 256, using BX
- D) 64K, using CX

**15. Which pair of memories is volatile?**

- A) SRAM and DRAM
- B) NVRAM and ROM
- C) Flash and EEPROM
- D) PROM and EPROM

**16. Which transfer method is best for a long cable with few wires?**

- A) Parallel ATA
- B) Serial
- C) Memory bus
- D) Parallel

**17. What is the size of the complete 8086 interrupt vector table?**

- A) 256 bytes
- B) 64 KB
- C) 1 KB
- D) 4 KB

**18. Which directive is used to define a byte?**

- A) EQU
- B) ENDS
- C) DW
- D) DB

**19. Which instruction loads the offset address of a variable into a register?**

- A) LAHF
- B) LEA
- C) LDS
- D) XLAT

**20. How much memory can a processor with a 24-bit address bus address?**

- A) 16 MB
- B) 64 KB
- C) 1 MB
- D) 4 GB

**21. AL = 0FH. What is AL after NEG AL?**

- A) F0H
- B) 1FH
- C) F1H
- D) 0EH

**22. A byte is at physical address 4A3C5H and DS = 4A00H. What is its offset?**

- A) 43C5H
- B) 03C5H
- C) 3C50H
- D) A3C5H

**23. Which processor was the first in this list with a 32-bit architecture?**

- A) 8080
- B) 8088
- C) 80286
- D) 80386

**24. Which group contains only microcontrollers?**

- A) Pentium, 80486, ESP32
- B) 8086, PIC, Core i9
- C) STM32, M68000, MIPS
- D) PIC, STM32, ESP32

**25. Which technology made it possible to put the MMU, cache and GPU on the processor chip?**

- A) Magnetic core
- B) Vacuum tubes
- C) CMOS
- D) Relay logic

**26. Why does an interrupt routine end with IRET and not RET?**

- A) IRET also restores the flags
- B) RET works only in macros
- C) IRET resets the CPU
- D) IRET is shorter

**27. Which conditional jump is taken when ZF = 1?**

- A) JNS
- B) JE
- C) JC
- D) JNE

**28. AL = 03H. What is AL after SHL AL, 1 is executed twice?**

- A) 18H
- B) 09H
- C) 06H
- D) 0CH

**29. SS = 3000H and SP = 0FFEH. What is the physical address of the top of the stack?**

- A) 3FFE0H
- B) 40FFEH
- C) 30FFEH
- D) 03FFEH

**30. Which transfer scheme moves data between a device and memory without the CPU handling each byte?**

- A) Program-controlled I/O
- B) DMA
- C) Asynchronous serial
- D) UART

**31. Which instruction clears AX to zero?**

- A) XOR AX, AX
- B) OR AX, AX
- C) CMP AX, AX
- D) NOT AX

**32. Which addressing mode is used in MOV AX, 20H[BX][SI]?**

- A) Register relative
- B) Based indexed
- C) Relative based indexed
- D) Direct

**33. How many address lines are needed for a 32K × 8 memory chip?**

- A) 15
- B) 12
- C) 14
- D) 16

**34. A system uses an 8K memory block with the 8086. How many address lines remain for decoding?**

- A) 8
- B) 7
- C) 13
- D) 12

**35. An 8-bit addition gives 7FH + 01H = 80H. Which flags are 1?**

- A) CF, SF and PF
- B) SF, OF and AF
- C) CF and ZF
- D) ZF and OF

**36. What happens to the instruction queue when a jump is executed?**

- A) It is emptied and refilled from the new address
- B) It is copied to the stack
- C) It continues with the old bytes
- D) It grows to 12 bytes

**37. Which computer generation used integrated circuits (SSI and MSI)?**

- A) Third
- B) Second
- C) Fourth
- D) First

**38. DS = 3000H, BX = 0100H, SI = 0050H. Which address does MOV AL, [BX][SI] read?**

- A) 03150H
- B) 30050H
- C) 30100H
- D) 30150H

**39. Which directive creates repeated data, for example 20 zero bytes?**

- A) PTR
- B) EQU
- C) ASSUME
- D) DUP

**40. Why did short instruction encodings matter when the 8086 was introduced?**

- A) Compilers were excellent
- B) Programs were stored on the CPU
- C) Memory was expensive
- D) The 8086 had no registers

## Part III: Define

**41. Assembler**

**42. Bus Interface Unit (BIU)**

**43. Immediate addressing**

**44. Interface**

**45. Microprocessor**

**46. Macro**

**47. Stack**

**48. Integrated circuit**

**49. Logical address**

**50. Chip select (CS)**

---

# Answer Key

## Part I

**1. True (Ch. 2)**  
Small programs do not need the full 64 KB of each segment, so segments may overlap.

**2. True (Ch. 5)**  
Both have a clock line. UART has none.

**3. False (Ch. 2)**  
Only the BIU handles bus transfers; the EU asks the BIU for data.

**4. False (Ch. 3)**  
TEST performs AND but updates only the flags.

**5. True (Ch. 2)**  
INTR is maskable with CLI (IF = 0). NMI is not.

**6. False (Ch. 6)**  
Flash is non-volatile.

**7. False (Ch. 1)**  
That describes a microcontroller. A microprocessor needs external memory and I/O.

**8. True (Ch. 3)**  
SAR copies the old MSB into the new MSB. SHR inserts 0.

**9. False (Ch. 3)**  
This is register addressing. Both operands are in registers.

**10. True (Ch. 1)**  
RISC instructions are simpler, so more of them are needed.

## Part II

**11. D) When CX = 0 or a match is found (Ch. 3)**  
It repeats while not equal. A match sets ZF = 1 and stops it.

**12. B) SS (Ch. 2)**  
BP is meant for data in the stack, so the 8086 uses SS by default.

**13. C) Physical connectors (Ch. 5)**  
These form the tangible connection between devices.

**14. A) 64K, using DX (Ch. 2)**  
I/O addresses are at most 16 bits (2^16 = 64K) and DX is the I/O pointer.

**15. A) SRAM and DRAM (Ch. 6)**  
Both types of RAM lose data when power is removed; the others keep it.

**16. B) Serial (Ch. 5)**  
Serial needs only a single data line.

**17. C) 1 KB (Ch. 4)**  
256 vectors × 4 bytes = 1024 bytes.

**18. D) DB (Ch. 4)**  
DB = Define Byte.

**19. B) LEA (Ch. 3)**  
LEA = Load Effective Address. LDS loads a register and DS from memory.

**20. A) 16 MB (Ch. 1)**  
2^24 bytes = 16 MB, as in the 80286.

**21. C) F1H (Ch. 3)**  
Invert 0FH to get F0H and add 1: F1H, the 2's complement.

**22. B) 03C5H (Ch. 2)**  
Offset = 4A3C5H − 4A000H = 003C5H, so the 16-bit offset is 03C5H.

**23. D) 80386 (Ch. 1)**  
The 80386 (1985) brought 32-bit processing and a 4 GB programming model.

**24. D) PIC, STM32, ESP32 (Ch. 1)**  
The other groups include microprocessors such as the 8086, Core i9, Pentium and M68000.

**25. C) CMOS (Ch. 1)**  
CMOS fabrication allows very many small, low-power transistors on one chip.

**26. A) IRET also restores the flags (Ch. 4)**  
An interrupt pushes flags, CS and IP, and IRET restores all three.

**27. B) JE (Ch. 3)**  
JE/JZ jumps when the zero flag is 1, which means the compared values were equal.

**28. D) 0CH (Ch. 3)**  
Each left shift multiplies by 2: 3 → 6 → 12 = 0CH.

**29. C) 30FFEH (Ch. 2)**  
30000H + 0FFEH = 30FFEH.

**30. B) DMA (Ch. 5)**  
In Direct Memory Access, a controller does the transfer.

**31. A) XOR AX, AX (Ch. 3)**  
Any value XOR itself is 0. OR with itself and CMP leave AX unchanged.

**32. C) Relative based indexed (Ch. 3)**  
It has a base (BX), an index (SI) and a displacement (20H).

**33. A) 15 (Ch. 6)**  
32K = 2^15.

**34. B) 7 (Ch. 6)**  
8K needs 13 lines and 20 − 13 = 7.

**35. B) SF, OF and AF (Ch. 2)**  
+127 + 1 is too large for a signed byte, so OF = 1. MSB = 1 gives SF = 1. F + 1 gives AF = 1. No carry out, and 80H has one 1 (PF = 0).

**36. A) It is emptied and refilled from the new address (Ch. 2)**  
The pre-fetched bytes belong to the old path, so they are discarded.

**37. A) Third (Ch. 1)**  
ICs placed several transistors on one chip in the 1960s–70s.

**38. D) 30150H (Ch. 3)**  
30000H + 0100H + 0050H = 30150H.

**39. D) DUP (Ch. 4)**  
Example: BUF DB 20 DUP(0).

**40. C) Memory was expensive (Ch. 1)**  
Short programs saved costly memory and were fetched faster. Compilers were poor at that time.

## Part III

**41. Assembler (Ch. 3):** A program that translates assembly language mnemonics into binary machine code.  
*A compiler does the same for high-level languages.*

**42. Bus Interface Unit (BIU) (Ch. 2):** The unit of the 8086 that handles all transfers of data and addresses on the buses and fetches instructions.  
*It contains the segment registers, IP, queue and address adder.*

**43. Immediate addressing (Ch. 3):** An addressing mode in which the data is part of the instruction itself.  
*Example: MOV AX, 0005H.*

**44. Interface (Ch. 5):** A point of interaction or communication between different systems, components or entities.  
*It can be physical (USB port) or software (API).*

**45. Microprocessor (Ch. 1):** A programmable electronic chip that acts as the CPU: it processes data according to instructions stored in memory.  
*It needs external memory and I/O.*

**46. Macro (Ch. 4):** A named block of code that the assembler inserts at every place where its name is used.  
*No CALL or RET is needed.*

**47. Stack (Ch. 2):** A section of memory used to store addresses and data temporarily while a subprogram is executing.  
*It is addressed by SS:SP and works as last-in-first-out.*

**48. Integrated circuit (Ch. 1):** A circuit with many transistors built on a single semiconductor chip.  
*First made in 1958 (Kilby, Noyce); it led to the microprocessor.*

**49. Logical address (Ch. 2):** An address written as segment:offset, for example 03C1H:38A0H.  
*The BIU converts it to a 20-bit physical address (here 03C10H + 38A0H = 074B0H).*

**50. Chip select (CS) (Ch. 6):** An input that enables a memory chip so that it responds to the address and control signals.  
*It is driven by the address decoder.*

