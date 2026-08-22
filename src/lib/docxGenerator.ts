import { 
  Document, 
  Packer, 
  Paragraph, 
  TextRun, 
  AlignmentType, 
  HeadingLevel, 
  Table, 
  TableRow, 
  TableCell, 
  WidthType,
  BorderStyle,
  Header,
  Footer,
  PageNumber,
  NumberFormat
} from "docx";
import { saveAs } from "file-saver";

export interface Question {
  number: number;
  type: string;
  difficulty: string;
  text: string;
  passage?: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  answer: string;
  explanation: string;
  section: string;
}

export async function downloadExamDocx(questions: Question[], filename: string = "De_Thi_Thu_TN_Tieng_Anh_2026.docx") {
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Times New Roman",
            size: 24,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              right: 720,
              bottom: 720,
              left: 720,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun("Trang "),
                  new TextRun({ children: [PageNumber.CURRENT] }),
                  new TextRun(" / "),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES] }),
                ],
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
        },
        children: [
          // Header Table
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
              insideHorizontal: { style: BorderStyle.NONE },
              insideVertical: { style: BorderStyle.NONE },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        children: [new TextRun({ text: "SỞ GIÁO DỤC VÀ ĐÀO TẠO", bold: true, size: 24 })],
                        alignment: AlignmentType.CENTER,
                      }),
                      new Paragraph({
                        children: [new TextRun({ text: "TRƯỜNG THPT .....................", bold: true, size: 24 })],
                        alignment: AlignmentType.CENTER,
                      }),
                      new Paragraph({
                        children: [new TextRun({ text: "--------------------", size: 24 })],
                        alignment: AlignmentType.CENTER,
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        children: [new TextRun({ text: "ĐỀ THI THỬ TN THPT NĂM HỌC 2025 - 2026", bold: true, size: 24 })],
                        alignment: AlignmentType.CENTER,
                      }),
                      new Paragraph({
                        children: [new TextRun({ text: "Bài thi: NGOẠI NGỮ; Môn thi: TIẾNG ANH", bold: true, size: 24 })],
                        alignment: AlignmentType.CENTER,
                      }),
                      new Paragraph({
                        children: [new TextRun({ text: "Thời gian làm bài: 50 phút", italics: true, size: 24 })],
                        alignment: AlignmentType.CENTER,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({ spacing: { before: 200, after: 200 } }),
          
          // Candidate Info
          new Paragraph({ children: [new TextRun({ text: "Họ, tên thí sinh: ...........................................................................", size: 24 })] }),
          new Paragraph({ children: [new TextRun({ text: "Số báo danh: .................................................................................", size: 24 })] }),
          new Paragraph({ spacing: { after: 400 } }),

          // Test Content
          ...generateTestContent(questions),
          
          // Page Break before Answer Key
          new Paragraph({ pageBreakBefore: true }),
          new Paragraph({
            text: "ĐÁP ÁN",
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          ...generateAnswerKey(questions),

          // Page Break before Explanations
          new Paragraph({ pageBreakBefore: true }),
          new Paragraph({
            text: "HƯỚNG DẪN GIẢI CHI TIẾT",
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          ...generateExplanations(questions),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, filename);
}

function generateTestContent(questions: Question[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];

  const getSectionHeader = (number: number) => {
    switch (number) {
      case 1:
        return "Read the following passage and mark the letter A, B, C or D on your answer sheet to indicate the best answer to each of the following questions from 1 to 8.";
      case 9:
        return "Read the following piece of news and mark the letter A, B, C or D on your answer sheet to indicate the option that best fits each of the numbered blanks from 9 to 14.";
      case 15:
        return "Mark the letter A, B, C or D on your answer sheet to indicate the best arrangement of utterances or sentences to make a cohesive and coherent exchange or text";
      case 20:
        return "Read the following passage and mark the letter A, B, C or D on your answer sheet to indicate the best answer to each of the following questions from 20 to 29.";
      case 30:
        return "Read the following leaflet and mark the letter A, B, C or D on your answer sheet to indicate the option that best fits each of the numbered blanks from 30 to 35.";
      case 36:
        return "Read the following passage and mark the letter A, B, C or D on your answer sheet to indicate the option that best fits each of the numbered blanks from 36 to 40.";
      default:
        return null;
    }
  };

  questions.forEach((q, index) => {
    const header = getSectionHeader(q.number);
    if (header) {
      paragraphs.push(new Paragraph({
        children: [new TextRun({ text: header, bold: true, italics: true, size: 24 })],
        spacing: { before: 400, after: 200 },
      }));
    }

    // Handle Passage (only if it's the first time we see this passage in this section)
    if (q.passage) {
      const prevQuestion = index > 0 ? questions[index - 1] : null;
      if (!prevQuestion || prevQuestion.passage !== q.passage) {
        const passageLines = q.passage.split('\n');
        
        paragraphs.push(new Paragraph({
          children: passageLines.map((line, i) => new TextRun({ 
            text: line, 
            size: 24,
            break: i > 0 ? 1 : 0 
          })),
          spacing: { before: 200, after: 200 },
          alignment: AlignmentType.JUSTIFIED,
        }));
      }
    }

    // Question text
    const textLines = q.text.split('\n');
    paragraphs.push(new Paragraph({
      children: [
        new TextRun({ text: `Câu ${q.number}: `, bold: true, size: 24 }),
        ...textLines.map((line, i) => new TextRun({ 
          text: line, 
          size: 24,
          break: i > 0 ? 1 : 0
        })),
      ],
      spacing: { before: 200, after: 120 },
    }));

    // Options
    const opts = q.options;
    const optA = `A. ${opts.A}`;
    const optB = `B. ${opts.B}`;
    const optC = `C. ${opts.C}`;
    const optD = `D. ${opts.D}`;
    
    const totalLength = optA.length + optB.length + optC.length + optD.length;

    if (totalLength < 60) {
      // All on one line with generous spacing
      paragraphs.push(new Paragraph({
        children: [
          new TextRun({ text: optA.padEnd(25, " "), size: 24 }),
          new TextRun({ text: optB.padEnd(25, " "), size: 24 }),
          new TextRun({ text: optC.padEnd(25, " "), size: 24 }),
          new TextRun({ text: optD, size: 24 }),
        ],
        spacing: { after: 120 },
      }));
    } else if (totalLength < 100) {
      // Two lines
      paragraphs.push(new Paragraph({
        children: [
          new TextRun({ text: optA.padEnd(45, " "), size: 24 }),
          new TextRun({ text: optB, size: 24 }),
        ],
        spacing: { after: 0 },
      }));
      paragraphs.push(new Paragraph({
        children: [
          new TextRun({ text: optC.padEnd(45, " "), size: 24 }),
          new TextRun({ text: optD, size: 24 }),
        ],
        spacing: { after: 120 },
      }));
    } else {
      // Each on its own line
      [optA, optB, optC, optD].forEach((opt, i) => {
        paragraphs.push(new Paragraph({
          children: [new TextRun({ text: opt, size: 24 })],
          spacing: { after: i === 3 ? 120 : 0 },
        }));
      });
    }
  });

  return paragraphs;
}

function generateAnswerKey(questions: Question[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  // Render in a grid-like way or simple list
  for (let i = 0; i < questions.length; i += 5) {
    const chunk = questions.slice(i, i + 5);
    paragraphs.push(new Paragraph({
      children: chunk.map(q => new TextRun({ text: `${q.number}.${q.answer}      `, size: 24 })),
      spacing: { after: 120 },
    }));
  }
  return paragraphs;
}

function generateExplanations(questions: Question[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  questions.forEach(q => {
    paragraphs.push(new Paragraph({
      children: [
        new TextRun({ text: `Câu ${q.number}: (${q.difficulty}) `, bold: true, size: 24 }),
        new TextRun({ text: q.answer, bold: true, color: "FF0000", size: 24 }),
      ],
      spacing: { before: 200, after: 80 },
    }));
    
    const explanationLines = q.explanation.split('\n');
    paragraphs.push(new Paragraph({
      children: explanationLines.map((line, i) => new TextRun({ 
        text: line, 
        size: 24, 
        break: i > 0 ? 1 : 0
      })),
      spacing: { after: 200 },
    }));
  });
  return paragraphs;
}
