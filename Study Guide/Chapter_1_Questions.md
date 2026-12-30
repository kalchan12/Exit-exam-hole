# Chapter 1: Introduction to Microcomputers and Microprocessors

30 questions: 20 choice and 10 define. The answer key with explanations is at the end.

## Part A: Choose the correct answer

**1. Which statement best describes a microprocessor?**

- A) A complete computer with memory and I/O devices
- B) A storage device that holds programs permanently
- C) A chip that only converts analog signals to digital
- D) A programmable chip that acts as the CPU of a computer

**2. Which device has the CPU, RAM, ROM, I/O ports and timers on a single chip?**

- A) Address decoder
- B) Microcontroller
- C) Microprocessor
- D) Coprocessor

**3. What was the first commercially available microprocessor?**

- A) Intel 8080
- B) Intel 4004
- C) Intel 8008
- D) Intel 8086

**4. What does Moore's Law state?**

- A) The size of programs doubles with each new CPU
- B) The clock speed of a CPU doubles every ten years
- C) The price of memory halves every month
- D) The number of transistors in an IC doubles about every two years

**5. Which technology defined the second generation of computers?**

- A) Integrated circuits
- B) Transistors
- C) Microprocessors
- D) Vacuum tubes

**6. How does the 8088 differ from the 8086?**

- A) It has an 8-bit external data bus
- B) It has a 24-bit address bus
- C) It has a 32-bit internal architecture
- D) It has no segment registers

**7. Which processor introduced 24-bit addressing with memory protection and virtual memory?**

- A) 80286
- B) 8088
- C) 8086
- D) 8080

**8. Which is a feature of RISC processors?**

- A) Hand-written assembly that is easier than on CISC
- B) Few, simple instructions that make pipelining easier
- C) Many complex instructions with multiple steps
- D) Shorter programs than CISC for the same task

**9. The Intel 8086 belongs to which architecture class?**

- A) Microcontroller
- B) RISC
- C) Vacuum-tube logic
- D) CISC

**10. DRAM stores each bit using which structure?**

- A) A flip-flop latch
- B) A fuse link
- C) A transistor and a capacitor
- D) A magnetic spot

**11. Which of these is permanent (storage) memory?**

- A) DRAM
- B) SRAM
- C) Flash
- D) Cache

**12. What is needed between the microprocessor and an I/O device?**

- A) A cooling fan
- B) An interface controller
- C) A second microprocessor
- D) A compiler

**13. What limits the clock frequency of a microprocessor?**

- A) The size of the hard disk
- B) The number of I/O devices
- C) Voltage level and dissipated heat
- D) The programming language used

**14. Which processor combined a 386, a 387 coprocessor and an 8K cache on one chip?**

- A) 80486
- B) 80286
- C) 8086
- D) Pentium III

**15. Which application is best suited to a microcontroller?**

- A) Scientific supercomputing
- B) High-end video editing
- C) Running a database server
- D) Controlling a washing machine

**16. Which company was the 8008 originally designed for, as a CRT display controller?**

- A) Apple
- B) IBM
- C) Motorola
- D) Datapoint

**17. How many transistors did the Intel 8086 have?**

- A) 29,000
- B) 1,200,000
- C) 130,000
- D) 2,300

**18. Which classification puts the Intel 8085 and Zilog Z80 together?**

- A) 32-bit processors
- B) 16-bit processors
- C) 8-bit processors
- D) 4-bit processors

**19. What is the role of buses in a microcomputer?**

- A) They store programs permanently
- B) They execute the instructions
- C) They connect the components and carry data between them
- D) They cool the processor

**20. Which memory is built from flip-flop latches?**

- A) SRAM
- B) Flash
- C) DRAM
- D) Hard disk

## Part B: Define

**21. Microcomputer**

**22. Microcontroller**

**23. Moore's Law**

**24. CISC**

**25. RISC**

**26. Clock frequency**

**27. Bus**

**28. CMOS**

**29. SRAM**

**30. DRAM**

---

# Answer Key

## Part A

**1. D) A programmable chip that acts as the CPU of a computer**  
A microprocessor is only the CPU. It needs external memory and I/O to become a complete microcomputer.

**2. B) Microcontroller**  
This is the definition of a microcontroller (system-on-a-chip). A microprocessor contains only the CPU part.

**3. B) Intel 4004**  
The 4-bit Intel 4004 came out in 1971 with 2,300 transistors and was designed for calculators.

**4. D) The number of transistors in an IC doubles about every two years**  
Gordon Moore made this observation about transistor count in 1965.

**5. B) Transistors**  
The order is: vacuum tubes (1st), transistors (2nd), integrated circuits (3rd), microprocessors (4th).

**6. A) It has an 8-bit external data bus**  
The 8088 has the same 16-bit core but an 8-bit external bus, which made cheaper boards possible. It was used in the IBM PC.

**7. A) 80286**  
24 address bits give 2^24 = 16 MB of physical memory. The 80286 appeared in 1982.

**8. B) Few, simple instructions that make pipelining easier**  
RISC uses simple instructions and simple hardware. The other three options describe CISC.

**9. D) CISC**  
The 8086 and the whole x86 family are Complex Instruction Set Computers.

**10. C) A transistor and a capacitor**  
DRAM uses transistor-capacitor cells. SRAM uses flip-flop latches.

**11. C) Flash**  
Flash keeps its data without power. SRAM, DRAM and cache are temporary memory.

**12. B) An interface controller**  
Devices differ from the CPU in speed and signals, so an interface controller connects them.

**13. C) Voltage level and dissipated heat**  
Speed rises with clock frequency, but voltage and heat put a limit on that frequency.

**14. A) 80486**  
The 80486 (about 1.2 million transistors) integrated all three.

**15. D) Controlling a washing machine**  
Microcontrollers are made for single control tasks at low cost and low power. The others need a powerful general-purpose CPU.

**16. D) Datapoint**  
The 8-bit Intel 8008 (1972) was designed for Datapoint Corporation.

**17. A) 29,000**  
2,300 is the 4004, 130,000 the 80286 and 1,200,000 the 80486.

**18. C) 8-bit processors**  
Processors can be classified by data bus width. Both of these are 8-bit.

**19. C) They connect the components and carry data between them**  
The slides call them data highways that connect the system components.

**20. A) SRAM**  
SRAM uses flip-flops. DRAM uses a transistor and a capacitor for each bit.

## Part B

**21. Microcomputer:** A small, inexpensive, complete computer system built around a microprocessor, with memory, I/O and buses.  
*The word 'complete' matters: the microprocessor alone is only one part.*

**22. Microcontroller:** A single chip that contains a CPU, RAM, ROM, I/O ports and timers, designed for a specific control task.  
*It is used in embedded systems such as remotes and IoT devices.*

**23. Moore's Law:** The observation that the number of transistors in an integrated circuit doubles about every two years.  
*It explains the growth from 2,300 transistors (4004) to 731 million (Core i7).*

**24. CISC:** Complex Instruction Set Computer: a processor with many complex, multi-step instructions.  
*It gives short programs, which mattered when memory was expensive. Example: x86.*

**25. RISC:** Reduced Instruction Set Computer: a processor with few, simple, mostly single-cycle instructions.  
*Programs are longer, but the hardware is simpler and easier to pipeline. Example: ARM.*

**26. Clock frequency:** The number of clock cycles per second, which sets the basic working speed of the processor.  
*It is limited by voltage and heat.*

**27. Bus:** A set of lines that carries data, addresses or control signals between system components.  
*It connects the CPU, memory and I/O.*

**28. CMOS:** Complementary Metal-Oxide-Semiconductor: the technology used to make modern low-power integrated circuits.  
*It lets the cache, MMU and GPU share the chip with the core.*

**29. SRAM:** Static RAM: fast, volatile memory that stores each bit in a flip-flop.  
*It is used for cache.*

**30. DRAM:** Dynamic RAM: volatile memory that stores each bit in a transistor-capacitor cell.  
*It is slower and cheaper than SRAM and is used as main memory.*

