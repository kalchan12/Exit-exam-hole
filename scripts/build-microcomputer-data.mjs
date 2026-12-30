/* global process, console */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const STUDY_DIR = path.join(ROOT, 'Study Guide');
const PUBLIC_DATA = path.join(ROOT, 'public', 'data');

const CHAPTER_FILES = [
  { file: 'Chapter_1_Questions.md', source: 'Microcomputer Ch. 1', chapter: 'Chapter 1', idPrefix: 'micro-ch1' },
  { file: 'Chapter_2_Questions.md', source: 'Microcomputer Ch. 2', chapter: 'Chapter 2', idPrefix: 'micro-ch2' },
  { file: 'Chapter_3_Questions.md', source: 'Microcomputer Ch. 3', chapter: 'Chapter 3', idPrefix: 'micro-ch3' },
  { file: 'Chapter_4_Questions.md', source: 'Microcomputer Ch. 4', chapter: 'Chapter 4', idPrefix: 'micro-ch4' },
  { file: 'Chapter_5_Questions.md', source: 'Microcomputer Ch. 5', chapter: 'Chapter 5', idPrefix: 'micro-ch5' },
  { file: 'Chapter_6_Questions.md', source: 'Microcomputer Ch. 6', chapter: 'Chapter 6', idPrefix: 'micro-ch6' },
];

const FINAL_FILE = {
  file: 'Final_Exam.md',
  source: 'Microcomputer Final Exam',
  chapter: 'Final Exam',
  idPrefix: 'micro-final',
};

function inferDifficulty(qText, type, chapter) {
  const lower = qText.toLowerCase();
  if (
    /[0-9a-f]{4}h|[0-9a-f]{2}h\s*\+|address line|decoding|physical address|offset|which flags are|repne scasb|74ls138|far call|intersegment/.test(
      lower,
    )
  ) {
    return 'hard';
  }
  if (type === 'true_false') return 'easy';
  if (type === 'define') {
    return chapter === 'Chapter 2' || chapter === 'Chapter 3' || chapter === 'Chapter 6'
      ? 'medium'
      : 'easy';
  }
  return 'medium';
}

function parseAnswerKey(answerSection) {
  const answers = new Map();
  // Match lines starting with **<num>. ...** followed by explanation lines until blank line or next heading/question
  const blocks = answerSection.split(/\n(?=\*\*\d+\.\s)/);

  for (const rawBlock of blocks) {
    const trimmed = rawBlock.trim();
    const headerMatch = trimmed.match(/^\*\*(\d+)\.\s+(.+?)\*\*(?:\s*\n([\s\S]*))?$/);
    if (!headerMatch) continue;

    const num = Number(headerMatch[1]);
    let headerText = headerMatch[2].trim();
    let rest = (headerMatch[3] || '').trim();

    // Strip any trailing section headings from rest
    rest = rest.replace(/\n#+\s.*[\s\S]*$/, '').trim();

    // Extract optional chapter tag e.g. "(Ch. 2)"
    let chapterRef;
    const chMatch = headerText.match(/\(Ch\.\s*(\d+)\)/i);
    if (chMatch) {
      chapterRef = `Chapter ${chMatch[1]}`;
      headerText = headerText.replace(/\s*\(Ch\.\s*\d+\)\s*/gi, ' ').trim();
    }

    // Handle Define answers written inline on the header line like "**21. Microcomputer:** A small..."
    let termTitle;
    let inlineDef;
    const colonAfterBold = headerText.match(/^([^:]+):\s*$/);
    if (colonAfterBold) {
      termTitle = colonAfterBold[1].trim();
      // Definition follows on the same line after closing **
      const afterHeader = trimmed.slice(headerMatch[0].indexOf('**', 2) + 2);
      const lines = afterHeader.split('\n').map(l => l.trim()).filter(Boolean);
      const cleanLines = lines.filter(l => !l.startsWith('#'));
      inlineDef = cleanLines[0] || '';
      rest = cleanLines.slice(1).join('\n').trim();
    }

    answers.set(num, { headerText, termTitle, inlineDef, explanation: rest, chapterRef });
  }

  return answers;
}

function parseQuestionsSection(qSection, isFinal) {
  const items = new Map();
  const lines = qSection.split('\n');
  let currentPart = 'mcq';
  let currentNum = null;
  let currentText = '';
  let currentOptions = [];

  const flush = () => {
    if (currentNum !== null && currentText.trim()) {
      items.set(currentNum, {
        num: currentNum,
        type: currentPart,
        question: currentText.trim(),
        options: currentOptions,
      });
    }
    currentNum = null;
    currentText = '';
    currentOptions = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^##\s+Part/i.test(line)) {
      flush();
      if (/true\s*or\s*false/i.test(line)) currentPart = 'true_false';
      else if (/define/i.test(line)) currentPart = 'define';
      else currentPart = 'mcq';
      continue;
    }

    const qMatch = line.match(/^\*\*(\d+)\.\s*(.*?)\*\*\s*(.*)$/);
    if (qMatch) {
      flush();
      currentNum = Number(qMatch[1]);
      // Final exam Part I True/False format: "**1.** Two 8086 segments..."
      currentText = qMatch[2] ? `${qMatch[2]} ${qMatch[3] || ''}`.trim() : (qMatch[3] || '').trim();
      continue;
    }

    const optMatch = line.match(/^-\s*([A-D]\)\s*.+)$/);
    if (optMatch && currentNum !== null) {
      currentOptions.push(optMatch[1].trim());
      continue;
    }
  }
  flush();

  // For Final Exam, ensure define vs mcq vs true_false are properly tagged
  if (isFinal) {
    for (const item of items.values()) {
      if (item.num <= 10) item.type = 'true_false';
      else if (item.num <= 40) item.type = 'mcq';
      else item.type = 'define';
    }
  }

  return items;
}

function buildQuestionList(spec, isFinal = false) {
  const filePath = path.join(STUDY_DIR, spec.file);
  const raw = fs.readFileSync(filePath, 'utf8');
  const splitIdx = raw.search(/\n#\s+Answer Key\b/i);
  if (splitIdx === -1) {
    throw new Error(`No "# Answer Key" section found in ${spec.file}`);
  }

  const qSection = raw.slice(0, splitIdx);
  const aSection = raw.slice(splitIdx);

  const parsedQs = parseQuestionsSection(qSection, isFinal);
  const parsedAs = parseAnswerKey(aSection);

  // Special pass for Define answers where definition is after `**` on the same line:
  // e.g. `**21. Microcomputer:** A small, inexpensive, complete computer system...`
  const defineRegex = /\*\*(\d+)\.\s+([^:*]+?)(?:\s*\(Ch\.\s*(\d+)\))?:\*\*\s*([^\n]+)(?:\n+([\s\S]*?))?(?=\n\*\*\d+\.|\n#+\s|$)/gi;
  let dm;
  while ((dm = defineRegex.exec(aSection)) !== null) {
    const num = Number(dm[1]);
    const term = dm[2].trim();
    const chNum = dm[3];
    const definition = dm[4].trim();
    const extraNote = (dm[5] || '').trim().replace(/^\*(.*)\*$/, '$1');
    parsedAs.set(num, {
      headerText: term,
      termTitle: term,
      inlineDef: definition,
      explanation: extraNote ? `${definition}\n\n**Exam Note:** ${extraNote}` : definition,
      chapterRef: chNum ? `Chapter ${chNum}` : undefined,
    });
  }

  // Also capture inline MCQ/TF header lines with trailing `(Ch. X)` inside `**...**`
  const mcqRegex = /\*\*(\d+)\.\s+(.+?)\*\*\s*(?:\n+([\s\S]*?))?(?=\n\*\*\d+\.|\n#+\s|$)/g;
  let mm;
  while ((mm = mcqRegex.exec(aSection)) !== null) {
    const num = Number(mm[1]);
    const existing = parsedAs.get(num);
    if (existing?.inlineDef) continue; // already handled as define
    let headerText = mm[2].trim();
    let chapterRef;
    const chMatch = headerText.match(/\(Ch\.\s*(\d+)\)/i);
    if (chMatch) {
      chapterRef = `Chapter ${chMatch[1]}`;
      headerText = headerText.replace(/\s*\(Ch\.\s*\d+\)\s*/gi, ' ').trim();
    }
    const explanation = (mm[3] || '').trim();
    parsedAs.set(num, { headerText, explanation, chapterRef });
  }

  const results = [];
  const nums = Array.from(parsedQs.keys()).sort((a, b) => a - b);

  for (const num of nums) {
    const q = parsedQs.get(num);
    const a = parsedAs.get(num);
    if (!a) {
      throw new Error(`Missing answer key entry for ${spec.file} #${num}`);
    }

    const id = `${spec.idPrefix}-q${String(num).padStart(2, '0')}`;
    const chapter = a.chapterRef || spec.chapter;
    let options = [];
    let answer = '';
    let questionText = q.question;
    let explanation = a.explanation || '';

    if (q.type === 'true_false') {
      options = ['True', 'False'];
      const tfMatch = a.headerText.match(/\b(True|False)\b/i);
      if (!tfMatch) {
        throw new Error(`Cannot parse True/False answer for ${id}: "${a.headerText}"`);
      }
      answer = tfMatch[1][0].toUpperCase() + tfMatch[1].slice(1).toLowerCase();
      if (!explanation) explanation = `The correct statement is **${answer}**.`;
    } else if (q.type === 'mcq') {
      options = q.options;
      if (options.length < 2) {
        throw new Error(`MCQ ${id} has fewer than 2 options: ${JSON.stringify(options)}`);
      }
      const letterMatch = a.headerText.match(/^([A-D])\)/i);
      if (letterMatch) {
        const matched = options.find(opt =>
          opt.toUpperCase().startsWith(`${letterMatch[1].toUpperCase()})`),
        );
        if (matched) answer = matched;
      }
      if (!answer) {
        const exact = options.find(opt => opt.trim() === a.headerText.trim());
        if (exact) answer = exact;
      }
      if (!answer || !options.includes(answer)) {
        throw new Error(
          `Cannot match MCQ answer for ${id}: "${a.headerText}" against ${JSON.stringify(options)}`,
        );
      }
      if (!explanation) {
        explanation = `Correct answer: **${answer}**.`;
      }
    } else if (q.type === 'define') {
      questionText = `Define: **${q.question.replace(/\.$/, '')}**`;
      options = [];
      answer = a.inlineDef || a.explanation.split('\n')[0] || a.headerText;
      explanation = a.explanation || answer;
      if (!answer || !explanation) {
        throw new Error(`Missing definition/explanation for ${id}`);
      }
    }

    results.push({
      id,
      type: q.type,
      question: questionText,
      options,
      answer,
      explanation,
      topic: 'Microcomputer & Interfacing',
      course: 'Microcomputer & Interfacing',
      chapter,
      difficulty: inferDifficulty(q.question, q.type, chapter),
      source: spec.source,
      major: 'Computer Science and Engineering',
      sub_type: 'course_prep',
    });
  }

  return results;
}

function buildNotesFromExpandedSummary() {
  const md = fs.readFileSync(path.join(STUDY_DIR, 'Summary_Expanded.md'), 'utf8');
  const sections = md.split(/\n(?=##\s+)/);

  const noteMeta = [
    {
      match: '## Chapter 1:',
      id: 'micro_note_ch1',
      title: 'Chapter 1: Introduction to Microcomputers and Microprocessors',
      summary:
        'Core definitions (µP vs. µC vs. microcomputer), system components, computer generations, Intel processor timeline, Moore’s Law, CMOS fabrication, and CISC vs. RISC.',
      key_points: [
        'Microprocessor = CPU only; Microcontroller = CPU + RAM + ROM + I/O + timers on one chip; Microcomputer = complete system.',
        'Moore’s Law (1965): transistor count on an IC doubles about every two years.',
        'Intel timeline: 4004 (4-bit, 2,300) → 8086 (16-bit, 29,000, 1 MB) → 8088 (8-bit ext bus) → 80286 (24-bit, 16 MB) → 80386 (32-bit, 4 GB) → 80486 (387 + 8K cache).',
        'CISC gives shorter programs (x86/8086); RISC uses simple single-cycle instructions that pipeline easily (ARM, MIPS).',
      ],
    },
    {
      match: '## Chapter 2:',
      id: 'micro_note_ch2',
      title: 'Chapter 2: 8086 Architecture, Pins and Bus Operation',
      summary:
        'BIU vs. EU pipelining, 6-byte FIFO queue, all 14 registers, flag register with worked examples, segmentation & physical address formula, pins/signals, memory banks, and bus cycles.',
      key_points: [
        '16-bit data bus, 20-bit address bus (1 MB), 40 pins, 14 registers, 6-byte queue, 64K I/O ports.',
        'Physical Address = (Segment × 10H) + Offset; default pairs: CS:IP, SS:SP, SS:BP, DS:BX/SI/DI, ES:DI.',
        'Status flags: CF, PF, AF, ZF, SF, OF; Control flags: DF, IF, TF. Slide error corrected: E8H + 39H has AF = 1.',
        'BHE/A0: 00 word, 01 odd byte (D15–D8), 10 even byte (D7–D0). RESET starts at FFFF0H; IVT is 00000H–003FFH.',
      ],
    },
    {
      match: '## Chapter 3:',
      id: 'micro_note_ch3',
      title: 'Chapter 3: Programming the 8086 in Assembly Language',
      summary:
        'Language levels, all 8 data addressing modes, 4 control transfer modes, the 6 instruction set groups, easily confused instruction pairs, and traced assembly examples.',
      key_points: [
        'Quick recognition: no brackets + number = immediate; brackets + number = direct; base + index + disp = relative based indexed.',
        'Intrasegment changes IP only (short jump: −128 to +127); intersegment changes both CS and IP.',
        'CMP/TEST update flags only; MUL/DIV/JA/JB are unsigned; IMUL/IDIV/JG/JL are signed.',
        'SHR fills MSB with 0; SAR preserves the sign bit. AAD goes BEFORE division; AAA/AAS/AAM go after.',
      ],
    },
    {
      match: '## Chapter 4:',
      id: 'micro_note_ch4',
      title: 'Chapter 4: Assembler Directives, Procedures, Macros and Interrupts',
      summary:
        'Assembler directives (DB, DW, DD, EQU, ASSUME, OFFSET, PTR, DUP), loop patterns, procedures vs. macros, and the 256-entry Interrupt Vector Table.',
      key_points: [
        'Directives instruct the assembler and generate no CPU machine code; ASSUME does not load DS at runtime.',
        'Procedure code is stored once (CALL/RET, saves memory); Macro code is expanded inline (faster, larger).',
        'NEAR call pushes IP; FAR call pushes CS and IP.',
        'IVT holds 256 × 4-byte vectors (IP then CS) = 1 KB at 00000H–003FFH. INT n vector is at 4 × n; ISR ends with IRET.',
      ],
    },
    {
      match: '## Chapter 5:',
      id: 'micro_note_ch5',
      title: 'Chapter 5: Interfacing Fundamentals',
      summary:
        'Physical vs. software interfaces, memory vs. I/O interfacing, serial vs. parallel, synchronous vs. asynchronous transfer, interrupt-driven I/O, and DMA.',
      key_points: [
        'Physical interfaces: USB, HDMI, Ethernet; Software interfaces: API, GUI, CLI, protocols.',
        'Serial sends 1 bit/line (long distance, few wires); Parallel sends many bits (short distance, high speed).',
        'Synchronous uses a shared clock (SPI, I2C); Asynchronous uses start/stop bits (UART).',
        'DMA moves data directly between device and memory without the CPU copying each byte.',
      ],
    },
    {
      match: '## Chapter 6:',
      id: 'micro_note_ch6',
      title: 'Chapter 6: Memory Devices and Interfacing',
      summary:
        'Volatile vs. non-volatile memory comparison (SRAM, DRAM, ROM, PROM, EPROM, EEPROM, Flash, NVRAM), address line math, 74LS138 decoder, and solved 8086 EPROM + RAM design.',
      key_points: [
        'Program memory must be non-volatile. EPROM erases whole chip via UV; EEPROM by byte; Flash by sector.',
        'Address lines needed: n = log2(N); remaining decoding lines = 20 − n (2K = 11, 4K = 12, 8K = 13, 16K = 14, 32K = 15).',
        '74LS138 is a 3-to-8 active-low decoder enabled when G1 = 1 and G2A = G2B = 0.',
        'Map EPROM to end at FFFFFH so the reset address FFFF0H is always in non-volatile memory.',
      ],
    },
    {
      match: '## Quick Review Cheat Sheet',
      id: 'micro_note_quick_review',
      title: 'Chapter 7: Quick Review Cheat Sheet (All Chapters)',
      summary:
        'One-page last-day revision sheet covering Chapters 1–6 formulas, pin definitions, flag rules, addressing shortcuts, and easily confused instruction pairs.',
      key_points: [
        '~80% of CSEg 4207 focuses on Chapters 1–3.',
        'Memorize PA = Seg × 10H + Offset, BHE/A0 bank rules, and flag bit positions.',
        'Review easily confused pairs: CMP/TEST, SHR/SAR, ROL/RCL, JA/JG, RET/IRET, LEA/MOV, AAD vs AAA.',
        'Check EPROM reset mapping (FE000H–FFFFFH) and 74LS138 enable inputs.',
      ],
    },
  ];

  const generated = [];
  for (const meta of noteMeta) {
    const found = sections.find(s => s.trim().startsWith(meta.match));
    if (!found) {
      throw new Error(`Could not locate section "${meta.match}" in Summary_Expanded.md`);
    }
    generated.push({
      id: meta.id,
      topic: 'Microcomputer & Interfacing',
      course: 'Microcomputer & Interfacing',
      title: meta.title,
      summary: meta.summary,
      key_points: meta.key_points,
      body: found.trim().replace(/\n---\s*$/, ''),
      source: 'Local',
      label: 'Course Material',
      major: 'CSE',
      date: '2026-12-30',
    });
  }
  return generated;
}

function main() {
  // 1. Build microcomputer-questions.json
  const allQuestions = [];
  for (const spec of CHAPTER_FILES) {
    const qs = buildQuestionList(spec, false);
    console.log(`Parsed ${spec.file}: ${qs.length} questions`);
    allQuestions.push(...qs);
  }
  const finalQs = buildQuestionList(FINAL_FILE, true);
  console.log(`Parsed ${FINAL_FILE.file}: ${finalQs.length} questions`);
  allQuestions.push(...finalQs);

  // Validate uniqueness & completeness
  const seenIds = new Set();
  for (const q of allQuestions) {
    if (seenIds.has(q.id)) throw new Error(`Duplicate ID: ${q.id}`);
    seenIds.add(q.id);
    if (!q.answer?.trim()) throw new Error(`Empty answer on ${q.id}`);
    if (!q.explanation?.trim()) throw new Error(`Empty explanation on ${q.id}`);
    if (q.type !== 'define' && !q.options.includes(q.answer)) {
      throw new Error(`Answer mismatch on ${q.id}: "${q.answer}" not in ${JSON.stringify(q.options)}`);
    }
  }

  fs.writeFileSync(
    path.join(PUBLIC_DATA, 'microcomputer-questions.json'),
    JSON.stringify(allQuestions, null, 2) + '\n',
    'utf8',
  );

  // 2. Update public/data/notes.json (preserve existing non-micro_note_* notes)
  const notesPath = path.join(PUBLIC_DATA, 'notes.json');
  const existingNotes = JSON.parse(fs.readFileSync(notesPath, 'utf8'));
  const keptNotes = existingNotes.filter(n => !String(n.id).startsWith('micro_note_'));
  const newNotes = buildNotesFromExpandedSummary();
  const mergedNotes = [...keptNotes, ...newNotes];

  fs.writeFileSync(notesPath, JSON.stringify(mergedNotes, null, 2) + '\n', 'utf8');

  const counts = { mcq: 0, true_false: 0, define: 0 };
  for (const q of allQuestions) counts[q.type]++;

  console.log(
    `\nSuccess! Generated ${allQuestions.length} Microcomputer questions ` +
      `(MCQ: ${counts.mcq}, T/F: ${counts.true_false}, Define: ${counts.define}).`,
  );
  console.log(`Updated notes.json: ${keptNotes.length} existing + ${newNotes.length} new = ${mergedNotes.length} total.`);
}

main();
