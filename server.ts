import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

let aiClient: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

export interface FileData {
  mimeType: string;
  data: string; // base64
}

export interface PartDetailedInput {
  text1: string;
  count1: number;
  text2?: string;
  count2?: number;
}

export interface ExamInputs {
  part1: PartDetailedInput;
  part2: PartDetailedInput;
  part3: PartDetailedInput;
  part4: PartDetailedInput;
  part5: PartDetailedInput;
  part6: PartDetailedInput;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON and URL-encoded body parsers with generous limits for file attachments
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Generate Exam endpoint
  app.post("/api/generate-exam", async (req, res) => {
    try {
      const { inputs, files } = req.body as {
        inputs: ExamInputs;
        files: Record<string, FileData | null>;
      };

      if (!inputs) {
        return res.status(400).json({ error: "Missing required inputs parameter." });
      }

      const prompt = `
You are an Expert English Exam Creator for the Vietnamese High School Graduation Exam (Kỳ thi Tốt nghiệp THPT Quốc gia môn Tiếng Anh). 
Your task is to generate a full 40-question multiple-choice test (from question 1 to 40), along with an Answer Key and Detailed Explanations in Vietnamese, strictly following the NEW FORMAT (2025/2026).

### TEST STRUCTURE AND REQUIREMENTS:

- PHẦN 1: BÀI ĐỌC 1 (Câu 1 - 8)
  + Độ dài: 300 - 330 từ. Chủ đề: ${inputs.part1?.text1 || "Tự chọn đề tài phù hợp đời sống/khoa học/xã hội"}
  + Cấu trúc & Mức độ: 
    Q1: Vocabulary (Synonym) [Hiểu]; 
    Q2: NOT mentioned [Biết]; 
    Q3: Reference (it/their...) [Biết]; 
    Q4: Paraphrase [Vận dụng]; 
    Q5: OPPOSITE [Hiểu]; 
    Q6: Which is TRUE [Hiểu]; 
    Q7: "Which paragraph mentions..." [Biết]; 
    Q8: "Which paragraph mentions..." [Vận dụng].
  ${files?.part1 ? "(Sử dụng file đính kèm cho Phần 1)" : ""}

- PHẦN 2: BÀI ĐIỀN TỪ (NEWS) (Câu 9 - 14)
  + Độ dài: 150 - 180 từ. Chủ đề: ${inputs.part2?.text1 || "Tự chọn bản tin thời sự/xã hội"}
  + Cấu trúc & Mức độ: 
    Q9: vocabulary (volume/amount/number/level) [Biết]; 
    Q10: Word form [Hiểu]; 
    Q11: Reduced relative clause (passive) [Biết]; 
    Q12: Collocation/Fixed phrase [Vận dụng]; 
    Q13: Relative pronoun [Biết]; 
    Q14: Phrasal verb [Hiểu].
  ${files?.part2 ? "(Sử dụng file đính kèm cho Phần 2)" : ""}

- PHẦN 3: SẮP XẾP CÂU/HỘI THOẠI (Câu 15 - 19)
  + Chủ đề: ${inputs.part3?.text1 || "Cultural diversity / Đa dạng văn hóa"}
  + Q15: Arrange paragraph (5 sentences) [Vận dụng].
  + Q16: Arrange dialogue (5 sentences) [Hiểu]. Rule: Alternating speakers A-B-A-B-A.
  + Q17: Arrange dialogue (3 sentences) [Biết]. Rule: Alternating speakers A-B-A-B-A.
  + Q18: Arrange letter body (5 sentences) [Hiểu]. 
    Rule: Fixed Salutation ("Dear Ms Smith,") and Closing ("Yours sincerely, ABC Bank") must be included in the "text" field but NOT as part of the items to be arranged.
    Format: The "text" field should look like:
    Dear Ms Smith,
    a. [Sentence]
    b. [Sentence]
    c. [Sentence]
    d. [Sentence]
    e. [Sentence]
    Yours sincerely, ABC Bank
  + Q19: Arrange paragraph (5 sentences) [Vận dụng].
  + CRITICAL Part 3 rule 1: DO NOT include instructional headers like "Choose the best order..." or "Arrange the dialogue..." inside the "text" field.
  + CRITICAL Part 3 rule 2: FOR EVERY ARRANGEMENT QUESTION (15-19), THE SENTENCES LABELED (a, b, c, d, e) IN THE "text" FIELD MUST BE IN A JUMBLED/INCORRECT ORDER. THE CORRECT ANSWER (A, B, C, or D) MUST REFLECT THE LOGICAL RE-ORDERING. ABSOLUTELY NEVER USE THE SEQUENCE "a-b-c-d-e" AS THE CORRECT ANSWER OR AS ANY OF THE FOUR OPTIONS.
  ${files?.part3 ? "(Sử dụng file đính kèm cho Phần 3)" : ""}

- PHẦN 4: BÀI ĐỌC 2 (Câu 20 - 29)
  + Độ dài: 350 - 380 từ. Chủ đề: ${inputs.part4?.text1 || "Tự chọn đề tài học thuật hoặc xã hội chuyên sâu"}
  + Cấu trúc & Mức độ: 
    Q20: Detail (According to para 1) [Hiểu]; 
    Q21: Vocabulary (Synonym) [Hiểu]; 
    Q22: "Which of the following best summarises paragraph 2?" [Hiểu]; 
    Q23: Detail [Biết]; 
    Q24: Detail [Biết]; 
    Q25: The phrase (____) in paragraph 3 refers to ____ [Biết]; 
    Q26: "Which of the following best paraphrases the underlined sentence in paragraph 4?" [Hiểu]; 
    Q27: Inference [Hiểu]; 
    Q28: Sentence insertion (Use symbols [I], [II], [III], [IV] in passage) [Hiểu]; 
    Q29: "Which of the following best summarises the passage?" [Vận dụng].
  ${files?.part4 ? "(Sử dụng file đính kèm cho Phần 4)" : ""}

- PHẦN 5: ĐIỀN TỪ (Tờ rơi/Đoạn văn ngắn) (Câu 30 - 35)
  + Độ dài: 120 - 150 từ. Chủ đề: ${inputs.part5?.text1 || "Tự chọn chủ đề lời khuyên/hướng dẫn/tờ rơi"}
  + Cấu trúc & Mức độ: 
    Q30: Conjunction (because/ although/ so…that/ such…that/ if/ comparison/ so that) [Biết]; 
    Q31: Preposition with verb [Biết]; 
    Q32: Quantifier (many/some/much/each) [Biết]; 
    Q33: Adjective-noun-noun order [Biết]; 
    Q34: Word choice (Collocation/Word choice) [Hiểu]; 
    Q35: Word choice (Collocation/Word choice) [Hiểu].
  ${files?.part5 ? "(Sử dụng file đính kèm cho Phần 5)" : ""}

- PHẦN 6: ĐIỀN MỆNH ĐỀ (Câu 36 - 40)
  + Độ dài: 200 - 230 từ. Chủ đề: ${inputs.part6?.text1 || "Tự chọn chủ đề giáo dục/nghề nghiệp/xã hội"}
  + Cấu trúc: Một đoạn văn dài có 5 khoảng trống. Mỗi câu hỏi yêu cầu chọn MỆNH ĐỀ (clauses) phù hợp nhất để điền vào khoảng trống.
  + Cấu trúc & Mức độ: 
    Q36: Relative clause in complex structure (e.g., each of which / in which...) [Hiểu]; 
    Q37: Identifying main verb (tense/voice) to complete the sentence [Biết]; 
    Q38: Clause starting with "This" (linking/reference) to represent a preceding idea [Hiểu]; 
    Q39: Concession/Contrast clause (starting with While...) [Vận dụng]; 
    Q40: Conclusion/Inversion/Emphasis pattern (e.g., Such... proves to be...) [Vận dụng].
  ${files?.part6 ? "(Sử dụng file đính kèm cho Phần 6)" : ""}

### ANTI-PATTERNS (PROHIBITED - VIOLATION WILL DISQUALIFY TEST):
1. FORBIDDEN ANSWER: NEVER use the sequence "a-b-c-d-e" or "a-b-c" as the correct answer (or even as an incorrect option) for any arrangement question (PHẦN 3).
2. FORBIDDEN ARRANGEMENT: DO NOT list the sentences (a, b, c, d, e) in their correct logical order in the "text" field. They MUST be scrambled.
3. FORBIDDEN DIALOGUE: Q16 & Q17 dialogues MUST strictly alternate A-B-A-B-A. No speaker can speak twice in a row.
4. FORBIDDEN HEADERS: DO NOT include instructions like "Choose the best order..." in the "text" field.

### INSTRUCTIONS FOR ATTACHED FILES:
If files are provided, prioritize their content for context/material.

### STRICT OUTPUT FORMAT:
Return a JSON object with a "questions" key containing 40 objects.
Each question object MUST have:
- "number": 1-40.
- "type": (string) e.g., "Reading Comprehension", "Vocabulary", "Grammar".
- "difficulty": "Biết", "Hiểu", "Vận dụng".
- "text": The question ONLY.
- "passage": For Reading/Cloze sections (PHẦN 1, 4, 5, 6), include the full passage ONLY for the FIRST question of that section. For all subsequent questions in the SAME section, leave the "passage" field as an empty string ("").
- "options": { "A": "...", "B": "...", "C": "...", "D": "..." }. For Q28, options must be A.[I], B.[II], C.[III], D.[IV].
- "answer": "A", "B", "C", or "D".
- "explanation": Concise explanation in Vietnamese (max 2 sentences).
- "section": "PHẦN 1", "PHẦN 2", etc.

### TOKEN SAVING REQUIREMENTS:
1. ONLY include the "passage" content for the FIRST question of any section (PHẦN 1, 2, 4, 5, 6). For all other questions in that same section, set "passage": "".
2. Keep "explanation" brief and focused.

CRITICAL:
1. Q16 & Q17 dialogues MUST alternate A-B-A-B-A. NO consecutive sentences from the same speaker.
2. Q18 letter body only.
3. Answer options for rearrangement (PHẦN 3) should NOT follow simple patterns like a-b-c-d-e.
4. Passage word counts must remain within the specified ranges.
5. NO markdown formatting in the fields.
6. Use Vietnamese ONLY in "explanation" and "difficulty". All other fields in English (except when text content necessitates it).
`;

      const parts: any[] = [{ text: prompt }];

      if (files) {
        Object.entries(files).forEach(([key, file]) => {
          if (file) {
            parts.push({
              text: `Attached file for ${key.toUpperCase()}:`,
            });
            parts.push({
              inlineData: {
                mimeType: file.mimeType,
                data: file.data,
              },
            });
          }
        });
      }

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: { parts },
        config: {
          responseMimeType: "application/json",
          maxOutputTokens: 16384,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.NUMBER },
                    type: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    text: { type: Type.STRING },
                    passage: { type: Type.STRING },
                    options: {
                      type: Type.OBJECT,
                      properties: {
                        A: { type: Type.STRING },
                        B: { type: Type.STRING },
                        C: { type: Type.STRING },
                        D: { type: Type.STRING },
                      },
                      required: ["A", "B", "C", "D"],
                    },
                    answer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    section: { type: Type.STRING },
                  },
                  required: [
                    "number",
                    "type",
                    "difficulty",
                    "text",
                    "options",
                    "answer",
                    "explanation",
                    "section",
                  ],
                },
              },
            },
            required: ["questions"],
          },
        },
      });

      if (!response || !response.text) {
        return res.status(500).json({ error: "Gemini API returned an empty response." });
      }

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Server generate-exam error:", error);
      const msg = error?.message || "Unknown error generating exam";
      res.status(500).json({ error: msg });
    }
  });

  // Vite middleware for development vs static build in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
