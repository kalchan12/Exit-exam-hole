# Chapter 5: Interfacing Fundamentals

30 questions: 20 choice and 10 define. The answer key with explanations is at the end.

## Part A: Choose the correct answer

**1. What is an interface?**

- A) A point of interaction between systems or components
- B) A type of volatile memory
- C) A program that translates assembly code
- D) A register in the Execution Unit

**2. Which is a software interface?**

- A) USB connector
- B) API
- C) Ethernet port
- D) HDMI

**3. Connecting a keyboard to a microprocessor is an example of what?**

- A) Memory interfacing
- B) Address decoding
- C) I/O interfacing
- D) Software interfacing

**4. What are communication protocols?**

- A) Memory chips
- B) Rules and formats for data exchange
- C) Displays and buttons
- D) Cables and connectors

**5. How does serial transfer send data?**

- A) One word at a time over sixteen lines
- B) All bytes together over one bus
- C) One bit at a time over a single line
- D) Eight bits at a time over eight lines

**6. Why is serial transfer preferred over long distances?**

- A) It uses more pins
- B) It needs fewer wires and is simpler
- C) It does not need a protocol
- D) It is always faster than parallel

**7. Which is an example of parallel transfer?**

- A) RS-232
- B) I2C
- C) Memory bus
- D) UART

**8. What is the main advantage of parallel transfer?**

- A) Better for long distances
- B) Higher data rate over short distances
- C) No connectors needed
- D) Fewer wires

**9. What synchronises sender and receiver in synchronous transfer?**

- A) The parity flag
- B) The instruction queue
- C) A clock signal
- D) Start and stop bits

**10. What frames each byte in asynchronous transfer?**

- A) Two address lines
- B) An interrupt vector
- C) A shared clock
- D) Start and stop bits

**11. Which one uses asynchronous transfer?**

- A) SPI
- B) Parallel ATA
- C) UART
- D) I2C

**12. What does DMA stand for?**

- A) Dynamic Memory Allocation
- B) Digital Machine Assembly
- C) Data Mode Address
- D) Direct Memory Access

**13. What is the main benefit of DMA?**

- A) The CPU does not have to move every byte
- B) It makes memory non-volatile
- C) It converts serial data to parallel
- D) It removes the need for memory

**14. In interrupt-driven transfer, when does the CPU serve the device?**

- A) Only when the CPU is reset
- B) Only when the memory is full
- C) After checking the device continuously
- D) When the device signals that it is ready

**15. Which component of an interface includes displays, buttons and indicators?**

- A) Logic and control components
- B) User interface components
- C) Communication protocols
- D) Physical connectors

**16. Which is a physical interface?**

- A) Ethernet port
- B) GUI
- C) Command line interface
- D) API

**17. What is the main purpose of an interface?**

- A) To let different elements work together despite their differences
- B) To change assembly code to binary
- C) To replace the microprocessor
- D) To increase the size of the memory

**18. Which pair uses serial transfer?**

- A) Parallel port and UART
- B) Memory bus and RS-232
- C) Parallel ATA and memory bus
- D) RS-232 and RS-485

**19. What is an advantage of asynchronous transfer?**

- A) It is simple and needs no shared clock
- B) It sends no extra bits
- C) It always gives the highest data rate
- D) It needs more wires

**20. What is an advantage of synchronous transfer?**

- A) No clock signal is needed
- B) Every byte has start and stop bits
- C) It works without a receiver
- D) Higher data rates and fewer timing problems

## Part B: Define

**21. Interfacing**

**22. Serial data transfer**

**23. Parallel data transfer**

**24. Asynchronous data transfer**

**25. DMA**

**26. Communication protocol**

**27. Synchronous data transfer**

**28. I/O interfacing**

**29. Memory interfacing**

**30. UART**

---

# Answer Key

## Part A

**1. A) A point of interaction between systems or components**  
An interface lets different systems exchange information or perform actions together.

**2. B) API**  
An API is made of rules used by programs. The others are physical (hardware) interfaces.

**3. C) I/O interfacing**  
A keyboard is an input device. Memory interfacing connects memory chips.

**4. B) Rules and formats for data exchange**  
Protocols are the agreed rules. Cables are physical connectors, and displays are user interface components.

**5. C) One bit at a time over a single line**  
Serial means sequential bits. Sending several bits together is parallel transfer.

**6. B) It needs fewer wires and is simpler**  
Fewer lines mean lower cost and simpler wiring.

**7. C) Memory bus**  
A memory bus moves many bits at once. UART, RS-232 and I2C are serial.

**8. B) Higher data rate over short distances**  
Many bits travel at the same time, but the many wires make it unsuitable for long distances.

**9. C) A clock signal**  
Both sides work in step with a clock.

**10. D) Start and stop bits**  
With no shared clock, the receiver uses start and stop bits to find each byte.

**11. C) UART**  
The A in UART stands for Asynchronous. SPI and I2C use a clock line.

**12. D) Direct Memory Access**  
DMA moves data directly between a device and memory.

**13. A) The CPU does not have to move every byte**  
The DMA controller handles the transfer, so the CPU is free for other work.

**14. D) When the device signals that it is ready**  
The device sends an interrupt, so the CPU does not waste time checking it.

**15. B) User interface components**  
These are the parts that people interact with.

**16. A) Ethernet port**  
Ports, cables and connectors are physical. The other three are software interfaces.

**17. A) To let different elements work together despite their differences**  
It joins elements that differ in hardware, software or functionality.

**18. D) RS-232 and RS-485**  
RS-232 and RS-485 are serial standards. The other pairs contain a parallel example.

**19. A) It is simple and needs no shared clock**  
It suits cases where clock synchronisation is difficult. It does send extra start and stop bits.

**20. D) Higher data rates and fewer timing problems**  
The shared clock keeps both sides in step.

## Part B

**21. Interfacing:** The process of connecting different systems or devices and enabling communication between them.  
*It ensures interoperability and data exchange.*

**22. Serial data transfer:** Sending bits one after another over a single communication line.  
*Needs few wires; good for long distances.*

**23. Parallel data transfer:** Sending several bits at the same time over multiple lines.  
*Fast, but suited to short distances.*

**24. Asynchronous data transfer:** Data transfer without a continuous clock signal, using start and stop bits to frame each byte.  
*Example: UART.*

**25. DMA:** Direct Memory Access: transfer of data directly between a device and memory without the CPU handling each byte.  
*It frees the CPU during large transfers.*

**26. Communication protocol:** A set of rules and formats that governs data exchange.  
*Both sides must follow the same rules.*

**27. Synchronous data transfer:** Data transfer in which a clock signal synchronises the sender and receiver.  
*Examples: SPI, I2C.*

**28. I/O interfacing:** Connecting the microprocessor to input or output devices.  
*Examples: a keyboard or a monitor.*

**29. Memory interfacing:** Connecting the microprocessor to memory devices.  
*It uses address, data and control lines.*

**30. UART:** Universal Asynchronous Receiver-Transmitter: a device for asynchronous serial communication.  
*It uses start and stop bits.*

