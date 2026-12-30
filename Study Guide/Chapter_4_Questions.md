# Chapter 4: Directives, Procedures, Macros and Interrupts

30 questions: 20 choice and 10 define. The answer key with explanations is at the end.

> **Note:** Chapter 4 is not in your slides. These questions use general 8086 knowledge, so compare them with your class notes.

## Part A: Choose the correct answer

**1. What is an assembler directive?**

- A) A flag that controls the assembler
- B) A command to the assembler that the CPU does not execute
- C) A type of hardware interrupt
- D) An instruction that the CPU executes first

**2. Which directive reserves and defines a word (2 bytes)?**

- A) DD
- B) EQU
- C) DB
- D) DW

**3. Which directive gives a name to a constant?**

- A) DUP
- B) ENDS
- C) EQU
- D) PROC

**4. What does ASSUME do?**

- A) Reserves space for the stack
- B) Loads DS with the data segment address
- C) Tells the assembler which segment register goes with each segment
- D) Ends the program

**5. What is true about a macro?**

- A) It always runs slower than a procedure
- B) Its code is copied each time it is used
- C) It is stored only once in memory
- D) It is called using CALL and RET

**6. Which instruction ends a normal procedure?**

- A) IRET
- B) ENDP
- C) RET
- D) HLT

**7. What does a FAR call push on the stack?**

- A) CS and IP
- B) DS and SI
- C) The flags only
- D) IP only

**8. How many interrupt types does the 8086 support?**

- A) 16
- B) 64
- C) 1024
- D) 256

**9. At which address is the vector of INT 21H stored?**

- A) 00084H
- B) 00042H
- C) 00021H
- D) 00210H

**10. What is pushed on the stack when an interrupt occurs?**

- A) Flags, CS and IP
- B) IP only
- C) DS, ES and SS
- D) AX, BX and CX

**11. Which interrupt type is caused by a divide error?**

- A) Type 1
- B) Type 4
- C) Type 0
- D) Type 2

**12. In MOV SI, OFFSET LIST, what is loaded into SI?**

- A) The offset address of LIST
- B) The segment address of LIST
- C) The number of items in LIST
- D) The first value in LIST

**13. How many bytes does LIST DB 10 DUP(0) reserve?**

- A) 0
- B) 10
- C) 20
- D) 1

**14. Which pair marks the start and end of a segment?**

- A) PROC and ENDP
- B) SEGMENT and ENDS
- C) MACRO and ENDM
- D) ORG and END

**15. CX = 5 before a loop that ends with LOOP. How many times does the body run?**

- A) 6
- B) 4
- C) 5
- D) 65536

**16. Which directive tells the assembler the size of a memory operand, as in INC BYTE PTR [BX]?**

- A) DUP
- B) ORG
- C) EQU
- D) PTR

**17. Which directives mark the start and end of a macro?**

- A) MACRO and ENDM
- B) PROC and ENDP
- C) SEGMENT and ENDS
- D) DB and DW

**18. Which interrupt type is NMI?**

- A) Type 0
- B) Type 3
- C) Type 1
- D) Type 2

**19. Which register is the counter used by LOOP?**

- A) BX
- B) CX
- C) SI
- D) AX

**20. When is a procedure better than a macro?**

- A) When the code is very short and speed matters most
- B) When no stack is available
- C) When the code is used only once
- D) When a long block of code is used many times and memory must be saved

## Part B: Define

**21. Assembler directive**

**22. Procedure**

**23. Macro**

**24. Interrupt**

**25. Interrupt vector table**

**26. Interrupt service routine (ISR)**

**27. NEAR procedure**

**28. FAR procedure**

**29. EQU**

**30. Software interrupt**

---

# Answer Key

## Part A

**1. B) A command to the assembler that the CPU does not execute**  
Directives such as DB and EQU guide the translation; the CPU never runs them.

**2. D) DW**  
DB = byte, DW = word, DD = double word.

**3. C) EQU**  
For example, COUNT EQU 10 replaces COUNT by 10 everywhere, without using memory.

**4. C) Tells the assembler which segment register goes with each segment**  
ASSUME only informs the assembler. The program must still load DS with MOV instructions.

**5. B) Its code is copied each time it is used**  
The assembler expands the macro at each use. This avoids CALL/RET time but uses more memory.

**6. C) RET**  
RET takes the return address from the stack. ENDP is only a directive marking the end of the text.

**7. A) CS and IP**  
The procedure is in another segment, so both CS and IP must be saved. A NEAR call pushes only IP.

**8. D) 256**  
Types 0 to 255. Each has a 4-byte vector, giving a 1 KB table.

**9. A) 00084H**  
The address is 4 × 21H = 84H.

**10. A) Flags, CS and IP**  
The flags are saved as well as the return address, which is why IRET is needed and not RET.

**11. C) Type 0**  
Type 0 = divide error, 1 = single step, 2 = NMI, 3 = breakpoint, 4 = overflow.

**12. A) The offset address of LIST**  
OFFSET returns the address of the variable in its segment, not its content.

**13. B) 10**  
DUP repeats the byte 0 ten times.

**14. B) SEGMENT and ENDS**  
PROC/ENDP mark procedures and MACRO/ENDM mark macros.

**15. C) 5**  
CX counts 5, 4, 3, 2, 1. When it becomes 0 the loop stops, so the body runs 5 times.

**16. D) PTR**  
BYTE PTR or WORD PTR removes doubt about the operand size.

**17. A) MACRO and ENDM**  
PROC/ENDP are for procedures and SEGMENT/ENDS for segments.

**18. D) Type 2**  
Its vector is at 4 × 2 = 00008H.

**19. B) CX**  
LOOP subtracts 1 from CX and repeats while CX is not 0.

**20. D) When a long block of code is used many times and memory must be saved**  
A procedure is stored only once. It needs the stack for the return address.

## Part B

**21. Assembler directive:** A statement that gives the assembler information and is not executed by the CPU.  
*Examples: DB, EQU, SEGMENT.*

**22. Procedure:** A named group of instructions stored once and used through CALL and RET.  
*It saves memory but adds the time of CALL and RET.*

**23. Macro:** A named group of instructions that the assembler copies into the program at each use.  
*It is faster than a procedure but makes the program larger.*

**24. Interrupt:** An event that suspends the current program and transfers control to a service routine.  
*It can come from hardware (INTR, NMI) or software (INT n).*

**25. Interrupt vector table:** The first 1 KB of memory (00000H–003FFH), which holds the addresses of 256 interrupt service routines.  
*Each vector has 4 bytes: IP and then CS.*

**26. Interrupt service routine (ISR):** The procedure that runs in response to an interrupt.  
*It ends with IRET.*

**27. NEAR procedure:** A procedure in the same code segment as the CALL.  
*Only IP is saved on the stack.*

**28. FAR procedure:** A procedure that can be called from a different code segment.  
*Both CS and IP are saved.*

**29. EQU:** A directive that gives a name to a constant value.  
*Example: COUNT EQU 10.*

**30. Software interrupt:** An interrupt caused by executing an INT instruction.  
*Example: INT 21H.*

