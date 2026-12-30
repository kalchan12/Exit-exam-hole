# Chapter 6: Memory Devices and Interfacing

30 questions: 20 choice and 10 define. The answer key with explanations is at the end.

## Part A: Choose the correct answer

**1. What kind of memory must program memory be?**

- A) Non-volatile
- B) Battery-free SRAM
- C) Dynamic
- D) Volatile

**2. Which memory is commonly used for cache?**

- A) SRAM
- B) EPROM
- C) DRAM
- D) Flash

**3. How is an EPROM erased?**

- A) By removing its battery
- B) By a RESET signal
- C) By exposing it to ultraviolet light
- D) By writing zeros to each byte

**4. Which memory can be programmed only once?**

- A) PROM
- B) Flash
- C) EEPROM
- D) EPROM

**5. What is the main difference between flash and EEPROM?**

- A) Flash is volatile, EEPROM is not
- B) Flash is erased by sector, EEPROM by byte
- C) Flash is read-only, EEPROM is not
- D) Flash needs UV light, EEPROM does not

**6. What is NVRAM usually made of?**

- A) EPROM with a window
- B) DRAM with a capacitor
- C) Masked ROM with a fuse
- D) SRAM with a battery backup

**7. How many address lines does a 4K × 8 chip need?**

- A) 13
- B) 12
- C) 11
- D) 10

**8. A 16K memory is interfaced to the 8086. How many address lines are left for decoding?**

- A) 14
- B) 8
- C) 6
- D) 4

**9. What does the CS pin of a memory chip do?**

- A) Carries the data
- B) Supplies the clock
- C) Refreshes the cells
- D) Selects or enables the chip

**10. How is the 8086's memory physically organised?**

- A) One bank of 1 MB
- B) Two banks of 512 KB
- C) Four banks of 256 KB
- D) Sixteen banks of 64 KB

**11. Which signal selects the odd memory bank?**

- A) NMI
- B) ALE
- C) READY
- D) BHE (active low)

**12. What type of decoder is the 74LS138?**

- A) 4-to-16
- B) 3-to-8
- C) 2-to-4
- D) 8-to-3

**13. When is the 74LS138 enabled?**

- A) G1 = 0 and both G2 inputs = 1
- B) All three enable inputs = 1
- C) G1 = 1 and both G2 inputs (active low) = 0
- D) All three enable inputs = 0

**14. Why is EPROM mapped to the top of the 8086 address space?**

- A) RAM cannot use low addresses
- B) The interrupt vectors are stored there
- C) The stack is always there
- D) Execution starts at FFFF0H after reset

**15. What is the address range of 8 KB of EPROM ending at FFFFFH?**

- A) FE000H–FFFFFH
- B) FC000H–FFFFFH
- C) F8000H–FFFFFH
- D) FF000H–FFFFFH

**16. Which memory type is programmed at the factory and cannot be changed?**

- A) EPROM
- B) Masked ROM
- C) PROM
- D) Flash

**17. Which control pin does a ROM chip have to put its data on the bus?**

- A) OE (output enable)
- B) ALE
- C) CLK
- D) WE (write enable)

**18. How many address lines does a 2K × 8 chip need?**

- A) 9
- B) 12
- C) 10
- D) 11

**19. In the solved example, which address line selects between ROM and RAM?**

- A) A19
- B) A0
- C) A13
- D) A12

**20. Why are two 4K × 8 chips connected in parallel in an 8086 system?**

- A) To make the memory non-volatile
- B) To halve the memory size
- C) To obtain a 16-bit data bus
- D) To remove the address decoder

## Part B: Define

**21. Volatile memory**

**22. EPROM**

**23. Address decoding**

**24. Memory bank**

**25. Flash memory**

**26. ROM**

**27. PROM**

**28. EEPROM**

**29. NVRAM**

**30. 74LS138**

---

# Answer Key

## Part A

**1. A) Non-volatile**  
The program must still be there after the power is switched off and on again.

**2. A) SRAM**  
SRAM is about four times faster than DRAM, though more expensive.

**3. C) By exposing it to ultraviolet light**  
UV light erases the entire chip, which can then be programmed again.

**4. A) PROM**  
PROM is also called one-time programmable (OTP).

**5. B) Flash is erased by sector, EEPROM by byte**  
Both are electrically erasable and non-volatile; the erase size differs.

**6. D) SRAM with a battery backup**  
The battery supplies just enough power to keep the SRAM data.

**7. B) 12**  
4K = 4096 = 2^12.

**8. C) 6**  
16K needs 14 lines, and 20 − 14 = 6.

**9. D) Selects or enables the chip**  
CS (chip select) comes from the output of the address decoder.

**10. B) Two banks of 512 KB**  
The even and odd banks give a 16-bit data bus. Logically it is one 1M × 8 memory.

**11. D) BHE (active low)**  
BHE = 0 enables D15–D8, the odd bank. A0 = 0 selects the even bank.

**12. B) 3-to-8**  
It has three inputs and eight active-low outputs.

**13. C) G1 = 1 and both G2 inputs (active low) = 0**  
Any other combination makes all outputs 1 (inactive).

**14. D) Execution starts at FFFF0H after reset**  
The first instruction after reset must be in non-volatile memory. The interrupt vectors are at the bottom.

**15. A) FE000H–FFFFFH**  
8 KB = 2000H bytes, and FFFFFH − 2000H + 1 = FE000H.

**16. B) Masked ROM**  
Its contents are hardwired during manufacture.

**17. A) OE (output enable)**  
A ROM is only read in normal use, so it needs an output enable and no write enable.

**18. D) 11**  
2K = 2048 = 2^11. The slide table shows 911, which is a typing error.

**19. C) A13**  
A13 = 1 selects ROM (FE000H–FFFFFH) and A13 = 0 selects RAM (FC000H–FDFFFH).

**20. C) To obtain a 16-bit data bus**  
One chip forms the even bank (D7–D0) and the other the odd bank (D15–D8).

## Part B

**21. Volatile memory:** Memory that loses its contents when the power is removed.  
*SRAM and DRAM are volatile; ROM and flash are not.*

**22. EPROM:** Erasable Programmable ROM: non-volatile memory programmed with a device programmer and erased by ultraviolet light.  
*It can be reused, so it is useful during development.*

**23. Address decoding:** Using the unused higher address lines to generate chip select signals for memory chips.  
*It makes sure that each address selects only the correct chip.*

**24. Memory bank:** A byte-wide section of memory; the 8086 has an even bank and an odd bank of 512 KB each.  
*Two banks together provide 16-bit transfers.*

**25. Flash memory:** High-density, low-cost, non-volatile memory that is electrically erased one sector at a time.  
*It is replacing many ROM types.*

**26. ROM:** Read Only Memory: non-volatile memory that keeps programs and data during a power failure.  
*It suits start-up programs.*

**27. PROM:** Programmable ROM: memory that is bought empty and can be programmed only once.  
*Also called one-time programmable (OTP).*

**28. EEPROM:** Electrically Erasable Programmable ROM: non-volatile memory that can be erased and rewritten byte by byte.  
*It is more expensive than flash.*

**29. NVRAM:** Non-volatile RAM: usually an SRAM with a battery backup.  
*It holds small amounts of critical data.*

**30. 74LS138:** A 3-to-8 line decoder used to generate chip select signals.  
*Its outputs are active low.*

