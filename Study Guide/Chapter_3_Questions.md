# Chapter 3: 8086 Assembly Programming

30 questions: 20 choice and 10 define. The answer key with explanations is at the end.

## Part A: Choose the correct answer

**1. What translates an assembly language program into machine code?**

- A) Assembler
- B) Compiler
- C) Decoder
- D) Editor

**2. Which addressing mode is used in MOV AX, 1234H?**

- A) Indexed
- B) Direct
- C) Register
- D) Immediate

**3. Which addressing mode is used in MOV AX, [1234H]?**

- A) Register indirect
- B) Based indexed
- C) Direct
- D) Immediate

**4. Which addressing mode is used in MOV AX, [BX][DI]?**

- A) Register relative
- B) Based indexed
- C) Direct
- D) Relative based indexed

**5. DS = 1000H and BX = 0200H. Which physical address does MOV AL, 10H[BX] read?**

- A) 01210H
- B) 10200H
- C) 12100H
- D) 10210H

**6. Which registers change in an intersegment jump?**

- A) Both CS and IP
- B) CS only
- C) IP only
- D) DS and SI

**7. What is the displacement range of a short jump?**

- A) 0 to 255
- B) −32768 to +32767
- C) −128 to +127
- D) −256 to +255

**8. Which instruction exchanges the contents of two operands?**

- A) XCHG
- B) LEA
- C) XLAT
- D) MOV

**9. What does CMP AX, BX do?**

- A) Subtracts BX from AX and changes only the flags
- B) Subtracts BX from AX and stores the result in AX
- C) Exchanges AX and BX if AX is larger
- D) Copies BX to AX if they are equal

**10. Which instruction should be used to multiply two signed numbers?**

- A) MUL
- B) IMUL
- C) AAM
- D) ADC

**11. AL = 85H. What is AL after SHR AL, 1?**

- A) C2H, with CF = 1
- B) 42H, with CF = 1
- C) 0AH, with CF = 1
- D) 42H, with CF = 0

**12. Which jump should follow CMP when the numbers are signed and you want 'greater than'?**

- A) JA
- B) JNE
- C) JG
- D) JC

**13. What does the LOOP instruction do each time?**

- A) Tests CX without changing it
- B) Decrements AX and jumps if ZF = 1
- C) Increments CX and jumps if CX is 0
- D) Decrements CX and jumps if CX is not 0

**14. What is the difference between CALL and JMP?**

- A) CALL can be used only once in a program
- B) CALL saves a return address on the stack
- C) JMP works only between segments
- D) JMP saves a return address on the stack

**15. Which instruction makes string operations move to higher addresses?**

- A) STC
- B) CLI
- C) CLD
- D) STD

**16. In which language level does one statement often produce many machine instructions?**

- A) Binary code
- B) Assembly language
- C) Machine language
- D) High-level language

**17. Which addressing mode is used in MOV CX, DX?**

- A) Register
- B) Immediate
- C) Direct
- D) Register indirect

**18. What does PUSH AX do?**

- A) Copies the top of the stack to AX
- B) Copies AX to the top of the stack
- C) Clears AX
- D) Exchanges AX with SP

**19. What does CBW do?**

- A) Clears the upper byte of AX
- B) Compares a byte with a word
- C) Extends the sign of AL into AH
- D) Converts a word to a byte

**20. Which instruction group do HLT, WAIT and NOP belong to?**

- A) Data transfer
- B) String
- C) Arithmetic
- D) Processor control

## Part B: Define

**21. Mnemonic**

**22. Addressing mode**

**23. Effective address (offset)**

**24. Intrasegment transfer**

**25. String (8086)**

**26. Machine language**

**27. Direct addressing**

**28. Based indexed addressing**

**29. Intersegment transfer**

**30. Conditional jump**

---

# Answer Key

## Part A

**1. A) Assembler**  
An assembler converts mnemonics to binary. A compiler does this for high-level languages.

**2. D) Immediate**  
There are no brackets, so 1234H is the data itself and is part of the instruction.

**3. C) Direct**  
The brackets show that 1234H is an offset address in the data segment.

**4. B) Based indexed**  
A base register (BX) plus an index register (DI) with no displacement is based indexed.

**5. D) 10210H**  
1000H × 10H + 0200H + 10H = 10210H. This is register relative mode.

**6. A) Both CS and IP**  
The target is in a different code segment, so a new segment and a new offset are both needed.

**7. C) −128 to +127**  
A short jump uses a signed 8-bit displacement. The 16-bit range belongs to the long jump.

**8. A) XCHG**  
XCHG swaps bytes or words. XLAT translates AL through a table, and MOV only copies one way.

**9. A) Subtracts BX from AX and changes only the flags**  
CMP is a subtraction whose result is discarded. Conditional jumps then use the flags.

**10. B) IMUL**  
IMUL is for signed values, MUL for unsigned ones.

**11. B) 42H, with CF = 1**  
85H = 10000101. Shifting right with a 0 in the MSB gives 01000010 = 42H, and the lost bit (1) goes to CF.

**12. C) JG**  
Greater/less is for signed numbers. JA (above) is for unsigned numbers.

**13. D) Decrements CX and jumps if CX is not 0**  
CX is the loop counter. LOOP subtracts 1 and repeats until CX reaches 0.

**14. B) CALL saves a return address on the stack**  
The saved address lets RET return to the calling program. JMP saves nothing.

**15. C) CLD**  
CLD clears DF to 0, which selects auto-increment. STD selects auto-decrement.

**16. D) High-level language**  
One C or Java statement may become many machine instructions. Assembly is about one to one.

**17. A) Register**  
Both operands are registers and there are no brackets.

**18. B) Copies AX to the top of the stack**  
PUSH stores a word on the stack; POP takes it back.

**19. C) Extends the sign of AL into AH**  
Convert Byte to Word fills AH with copies of the sign bit of AL.

**20. D) Processor control**  
They control the processor itself and do not process data.

## Part B

**21. Mnemonic:** A short 2–4 letter code that represents a machine instruction, such as SUB or XOR.  
*It is easier to remember than the binary code; the assembler translates it.*

**22. Addressing mode:** The way an instruction specifies its operand and how that operand is accessed.  
*The 8086 has eight modes for data and four for control transfer in this course.*

**23. Effective address (offset):** The offset of an operand in its segment, calculated from a base, an index and/or a displacement.  
*Adding segment × 10H gives the physical address. Your slides use 'effective address' for that full sum.*

**24. Intrasegment transfer:** A transfer of control to a location in the same code segment.  
*Only IP changes. In an intersegment transfer CS changes too.*

**25. String (8086):** A series of bytes or words stored in sequential memory locations.  
*String instructions such as MOVS use SI, DI, DF, and CX with REP.*

**26. Machine language:** The binary instruction codes that the CPU executes directly.  
*It is very hard for people to write.*

**27. Direct addressing:** An addressing mode in which the 16-bit offset of the data is written in the instruction.  
*Example: MOV AX, [5000H].*

**28. Based indexed addressing:** An addressing mode in which the offset is the sum of a base register and an index register.  
*Example: MOV AX, [BX][SI].*

**29. Intersegment transfer:** A transfer of control to a location in a different code segment.  
*Both CS and IP change.*

**30. Conditional jump:** An instruction that jumps only if a stated flag condition is true.  
*Example: JZ jumps if ZF = 1.*

