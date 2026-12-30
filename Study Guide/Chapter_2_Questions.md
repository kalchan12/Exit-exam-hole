# Chapter 2: 8086 Architecture, Pins and Bus Operation

30 questions: 20 choice and 10 define. The answer key with explanations is at the end.

## Part A: Choose the correct answer

**1. How much physical memory can the 8086 address?**

- A) 64 KB
- B) 16 MB
- C) 4 GB
- D) 1 MB

**2. Which unit of the 8086 fetches instructions from memory?**

- A) Execution Unit
- B) Arithmetic and Logic Unit
- C) Bus Interface Unit
- D) Flag register

**3. How long is the instruction queue of the 8086?**

- A) 4 bytes
- B) 6 bytes
- C) 8 bytes
- D) 16 bytes

**4. CS = 2500H and IP = 0120H. What is the physical address?**

- A) 25120H
- B) 26200H
- C) 37000H
- D) 02620H

**5. Which register holds the offset of the top of the stack?**

- A) BP
- B) SI
- C) IP
- D) SP

**6. After adding FFFFH + 0001H in 16 bits, which flags are all 1?**

- A) CF, OF, SF, ZF
- B) CF, SF, OF, PF
- C) OF, SF, PF, AF
- D) CF, ZF, AF, PF

**7. What does the parity flag check?**

- A) Whether the result is an even number
- B) Even number of 1s in the low byte of the result
- C) Odd number of 1s in the whole result
- D) Even number of 0s in the high byte

**8. What does DF = 1 cause in string instructions?**

- A) Strings are processed from high to low addresses
- B) String instructions are disabled
- C) Strings are processed from low to high addresses
- D) The string is copied twice

**9. Which signal is used to latch the address from the multiplexed bus?**

- A) READY
- B) HOLD
- C) DEN
- D) ALE

**10. Which statement about NMI is correct?**

- A) It is an output pin used in maximum mode
- B) It is edge triggered and cannot be masked by software
- C) It resets the processor
- D) It is level triggered and masked by IF

**11. If the active-low BHE is 0 and A0 is 0, what is transferred?**

- A) Nothing
- B) A byte at an odd address
- C) A whole word
- D) A byte at an even address

**12. Where does the 8086 start executing after RESET?**

- A) FFFF0H
- B) F0000H
- C) 003FFH
- D) 00000H

**13. Where are wait states (Tw) inserted in a bus cycle?**

- A) Between T1 and T2
- B) Before T1
- C) Between T3 and T4
- D) After T4

**14. What happens to the MN/MX pin in a single-processor system?**

- A) It is held high for minimum mode
- B) It is held low for minimum mode
- C) It is left as an output
- D) It is held high for maximum mode

**15. In the 8086, bytes at odd addresses are transferred on which lines?**

- A) D15–D8
- B) D7–D0
- C) A19–A16
- D) A15–A8

**16. Which pin does the WAIT instruction check?**

- A) READY
- B) TEST
- C) HOLD
- D) LOCK

**17. Which signal controls the direction of data through the transceivers in minimum mode?**

- A) ALE
- B) INTA
- C) M/IO
- D) DT/R

**18. Which memory area is reserved for the interrupt vector table?**

- A) F0000H–F03FFH
- B) 00400H–007FFH
- C) 00000H–003FFH
- D) FFFF0H–FFFFFH

**19. Which group of registers belongs to the BIU?**

- A) AX, BX, CX and DX
- B) SP, BP, SI and DI
- C) CS, DS, SS, ES and IP
- D) AX, IP, SP and flags

**20. Adding E8H + 39H in 8 bits gives 21H. Which flags are 1?**

- A) OF and SF
- B) CF, AF and PF
- C) CF and ZF
- D) PF and ZF

## Part B: Define

**21. Pipelining**

**22. Physical address**

**23. Segment register**

**24. Flag register**

**25. Wait state (Tw)**

**26. Execution Unit (EU)**

**27. Instruction queue**

**28. Instruction pointer (IP)**

**29. ALE**

**30. Real mode**

---

# Answer Key

## Part A

**1. D) 1 MB**  
It has a 20-bit address bus, and 2^20 bytes = 1 MB.

**2. C) Bus Interface Unit**  
The BIU does all bus transfers. The EU only decodes and executes.

**3. B) 6 bytes**  
The BIU pre-fetches up to six bytes into a first-in-first-out queue.

**4. A) 25120H**  
2500H × 10H = 25000H, and 25000H + 0120H = 25120H.

**5. D) SP**  
SS:SP always points to the top of the stack. BP is used to reach other data in the stack.

**6. D) CF, ZF, AF, PF**  
The result is 0000H with a carry: CF = 1, ZF = 1, AF = 1 (F + 1 carries out of bit 3), PF = 1 (zero 1s is even). SF and OF are 0.

**7. B) Even number of 1s in the low byte of the result**  
PF looks only at the lowest 8 bits and is 1 when the count of 1s is even.

**8. A) Strings are processed from high to low addresses**  
DF = 1 is auto-decrement mode. DF = 0 is auto-increment mode.

**9. D) ALE**  
Address Latch Enable shows that a valid address is on the lines and drives the external latches.

**10. B) It is edge triggered and cannot be masked by software**  
NMI is an edge-triggered input that causes a type 2 interrupt. INTR is the one that is level triggered and maskable.

**11. C) A whole word**  
Both banks are selected, so all 16 data lines are used.

**12. A) FFFF0H**  
RESET gives CS = F000H and IP = FFF0H, so the address is F0000H + FFF0H = FFFF0H.

**13. C) Between T3 and T4**  
If a device is not READY, the processor adds Tw between T3 and T4 to give it more time.

**14. A) It is held high for minimum mode**  
High = minimum mode (single processor). Low = maximum mode (multiprocessor).

**15. A) D15–D8**  
The odd bank is connected to the high half of the data bus and the even bank to D7–D0.

**16. B) TEST**  
The processor stays idle until the active-low TEST pin goes low.

**17. D) DT/R**  
DT/R: high = transmit (write), low = receive (read). DEN enables the transceivers.

**18. C) 00000H–003FFH**  
The first 1 KB is reserved for vectors. FFFF0H–FFFFFH is for start-up.

**19. C) CS, DS, SS, ES and IP**  
The BIU holds the segment registers and IP to form addresses. The other registers are in the EU.

**20. B) CF, AF and PF**  
There is a carry out (CF), 8 + 9 carries out of bit 3 (AF), and 21H has two 1s (PF). Lecture02 shows AF = 0, which is a mistake.

## Part B

**21. Pipelining:** Fetching the next instruction while the current instruction is being executed.  
*In the 8086 the BIU fills the queue while the EU executes.*

**22. Physical address:** The 20-bit address placed on the address bus, equal to segment × 10H + offset.  
*It differs from the logical address, which is the segment:offset pair.*

**23. Segment register:** A 16-bit register (CS, DS, SS, ES) that holds the upper 16 bits of the start address of a segment.  
*The lowest 4 bits are always 0, so segments start on 16-byte boundaries.*

**24. Flag register:** A 16-bit register whose bits show the condition of the last result or control the operation of the EU.  
*Six are status flags (C, P, A, Z, S, O) and three are control flags (T, I, D).*

**25. Wait state (Tw):** An extra clock state inserted between T3 and T4 when the addressed device is not ready.  
*It lets slow memory or I/O work with a fast processor.*

**26. Execution Unit (EU):** The unit of the 8086 that decodes and executes instructions.  
*It contains the ALU, flags, general-purpose, pointer and index registers.*

**27. Instruction queue:** A 6-byte first-in-first-out store in the BIU that holds pre-fetched instruction bytes.  
*It makes pipelining possible.*

**28. Instruction pointer (IP):** A 16-bit register that holds the offset of the next instruction byte in the code segment.  
*Next instruction address = CS × 10H + IP.*

**29. ALE:** Address Latch Enable: an output signal showing that a valid address is on the multiplexed lines.  
*It controls the external address latches.*

**30. Real mode:** The operating mode in which only the first 1 MB of memory is addressed using segment:offset.  
*It is the only mode of the 8086.*

