import { useState, useRef } from 'react';
import { generateExam, type FileData, type ExamInputs, type PartDetailedInput } from './services/geminiService';
import { motion, AnimatePresence } from 'motion/react';
import mammoth from 'mammoth';
import { 
  FileText, 
  Send, 
  Check, 
  Loader2, 
  BookOpen, 
  Settings2, 
  HelpCircle,
  Sparkles,
  RefreshCw,
  Download,
  Pencil,
  Save,
  X,
  Trash2,
  Upload,
  Image as ImageIcon,
  FileUp
} from 'lucide-react';
import { cn } from './lib/utils';
import { downloadExamDocx, type Question } from './lib/docxGenerator';

export default function App() {
  const [inputs, setInputs] = useState<ExamInputs>({
    part1: { text1: '', count1: 8 },
    part2: { text1: '', count1: 6 },
    part3: { text1: '', count1: 5 },
    part4: { text1: '', count1: 10 },
    part5: { text1: '', count1: 6 },
    part6: { text1: '', count1: 5 },
  });
  const [files, setFiles] = useState<Record<string, FileData | null>>({
    part1: null,
    part2: null,
    part3: null,
    part4: null,
    part5: null,
    part6: null,
  });
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [downloading, setDownloading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Đang phân tích yêu cầu...');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Question | null>(null);

  const loadingMessages = [
    'Đang soạn thảo bài đọc 1 cho Phần 1...',
    'Đang thiết lập bài điền từ News cho Phần 2...',
    'Đang xây dựng các câu sắp xếp logic cho Phần 3...',
    'Đang biên soạn bài đọc hiểu sâu cho Phần 4...',
    'Đang tạo ngữ liệu tờ rơi cho Phần 5...',
    'Đang thiết lập cấu trúc phức hợp cho Phần 6...',
    'Đang đối chiếu đáp án và viết lời giải chi tiết...',
    'Đang hoàn thiện định dạng chuyên nghiệp...',
  ];

  const handleGenerate = async () => {
    setLoading(true);
    setQuestions([]);
    
    let messageIndex = 0;
    const interval = setInterval(() => {
      setLoadingMessage(loadingMessages[messageIndex]);
      messageIndex = (messageIndex + 1) % loadingMessages.length;
    }, 3000);

    try {
      const responseText = await generateExam(inputs, files);
      if (!responseText) {
        throw new Error('AI không trả về kết quả. Vui lòng kiểm tra lại kết nối hoặc thử lại sau.');
      }
      
      console.log('Gemini Response received, length:', responseText.length);
      
      // Clean potential markdown code blocks and handle potential whitespace/control characters
      let cleanJson = responseText.trim();
      if (cleanJson.startsWith('```')) {
        cleanJson = cleanJson.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
      }

      try {
        const data = JSON.parse(cleanJson);
        if (data && data.questions && Array.isArray(data.questions)) {
          // Clean up any <br/> or other HTML tags from AI output
          // AND handle passage inheritance (only first question of a section might have it)
          let lastPassage = "";
          let lastSection = "";
          
          const cleanedQuestions = data.questions.map((q: any) => {
            const currentPassage = q.passage?.replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[^>]+(>|$)/g, "").trim() || "";
            const currentSection = q.section || "";
            
            // If section changed, reset lastPassage
            if (currentSection !== lastSection) {
              lastPassage = "";
              lastSection = currentSection;
            }
            
            // Use current passage or inherit from last valid one in same section
            const passageToUse = currentPassage || lastPassage;
            if (currentPassage) {
              lastPassage = currentPassage;
            }

            return {
              ...q,
              text: q.text?.replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[^>]+(>|$)/g, ""),
              passage: passageToUse,
              explanation: q.explanation?.replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[^>]+(>|$)/g, ""),
            };
          });
          setQuestions(cleanedQuestions);
        } else {
          throw new Error('Dữ liệu trả về không đúng định dạng (thiếu danh sách câu hỏi).');
        }
      } catch (parseError) {
        console.error('JSON Parse Error:', parseError, 'Raw text:', responseText);
        throw new Error('Lỗi xử lý dữ liệu từ AI. Vui lòng thử lại.');
      }
    } catch (error) {
      console.error('Error generating exam:', error);
      const errorMessage = error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
      alert(`Lỗi: ${errorMessage}`);
    } finally {
      clearInterval(interval);
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (questions.length > 0) {
      setDownloading(true);
      try {
        await downloadExamDocx(questions);
      } catch (error) {
        console.error('Error downloading docx:', error);
      } finally {
        setDownloading(false);
      }
    }
  };

  const handleReset = () => {
    setInputs({
      part1: { text1: '', count1: 8 },
      part2: { text1: '', count1: 6 },
      part3: { text1: '', count1: 5 },
      part4: { text1: '', count1: 10 },
      part5: { text1: '', count1: 6 },
      part6: { text1: '', count1: 5 },
    });
    setFiles({
      part1: null,
      part2: null,
      part3: null,
      part4: null,
      part5: null,
      part6: null,
    });
    setQuestions([]);
  };

  const handleFileChange = async (partId: string, file: File | null) => {
    if (!file) {
      setFiles(prev => ({ ...prev, [partId]: null }));
      return;
    }

    const reader = new FileReader();
    
    if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      // Handle DOCX with mammoth
      reader.onload = async (e) => {
        const arrayBuffer = e.target?.result as ArrayBuffer;
        try {
          const result = await mammoth.extractRawText({ arrayBuffer });
          setInputs(prev => {
            const partKey = partId as keyof ExamInputs;
            const current = prev[partKey];
            return {
              ...prev,
              [partKey]: {
                ...current,
                text1: ((current.text1 || "") + "\n\n[Nội dung từ file Word]:\n" + result.value).trim()
              }
            };
          });
          // We don't send docx as inlineData, we just use the extracted text
          setFiles(prev => ({ ...prev, [partId]: null }));
        } catch (err) {
          console.error('Error parsing docx:', err);
          alert('Không thể đọc file Word này.');
        }
      };
      reader.readAsArrayBuffer(file);
    } else if (file.type.startsWith('image/') || file.type === 'application/pdf') {
      // Handle Image and PDF as inlineData
      reader.onload = (e) => {
        const base64 = (e.target?.result as string).split(',')[1];
        setFiles(prev => ({
          ...prev,
          [partId]: {
            mimeType: file.type,
            data: base64
          }
        }));
      };
      reader.readAsDataURL(file);
    } else {
      alert('Định dạng file không được hỗ trợ. Vui lòng tải lên PDF, Ảnh hoặc Word (.docx).');
    }
  };

  const startEditing = (q: Question) => {
    setEditingId(q.number);
    setEditForm({ ...q });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm(null);
  };

  const saveEdit = () => {
    if (editForm) {
      setQuestions(prev => prev.map(q => q.number === editForm.number ? editForm : q));
      setEditingId(null);
      setEditForm(null);
    }
  };

  const deleteQuestion = (number: number) => {
    if (confirm('Bạn có chắc chắn muốn xóa câu hỏi này?')) {
      setQuestions(prev => prev.filter(q => q.number !== number));
    }
  };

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

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-indigo-100">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img 
              src="https://img.upanh.moe/DDBNQcM9/logo.png" 
              alt="Logo" 
              className="h-12 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
            <div className="flex flex-col">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 leading-tight">
                TẠO ĐỀ THI THỬ TN THPT <span className="text-indigo-600">MÔN TIẾNG ANH 2026</span>
              </h1>
              <p className="text-[10px] text-slate-500 font-medium">
                Theo chuẩn cấu trúc và mức độ nhận thức từ đề thi chính thức 2025 và các đề thi thử các Sở GD 2026
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={handleReset}
              className="text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors flex items-center gap-1"
            >
              <RefreshCw className="w-4 h-4" />
              Làm mới
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Inputs Section */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-2 mb-1">
                  <Settings2 className="w-4 h-4 text-indigo-600" />
                  <h2 className="font-semibold text-slate-800">Cấu hình đề thi</h2>
                </div>
                <p className="text-xs text-slate-500">Nhập chủ đề hoặc văn bản nguồn cho từng phần.</p>
              </div>
              
              <div className="p-6 space-y-6">
                {[
                  { id: 'part1', label: 'Phần 1: Bài đọc 1 (300-330 từ)', info: '8 câu hỏi: Từ vựng, NOT mentioned, Quy chiếu, Diễn giải, Trái nghĩa, TRUE, Paragraph mentions.' },
                  { id: 'part2', label: 'Phần 2: Bài điền từ News (150-180 từ)', info: '6 câu hỏi: Từ vựng, Từ loại, Rút gọn mệnh đề, Cụm từ cố định, Đại từ quan hệ, Phrasal verb.' },
                  { id: 'part3', label: 'Phần 3: Sắp xếp câu/hội thoại', info: '5 câu hỏi: Sắp xếp đoạn văn, hội thoại, thư/email.' },
                  { id: 'part4', label: 'Phần 4: Bài đọc 2 (350-380 từ)', info: '10 câu hỏi: Chi tiết, Từ vựng, Tóm tắt đoạn, Quy chiếu, Diễn giải, Suy luận, Chèn câu, Tóm tắt bài.' },
                  { id: 'part5', label: 'Phần 5: Điền từ Tờ rơi (120-150 từ)', info: '6 câu hỏi: Liên từ, Giới từ, Lượng từ, Trật tự tính từ, Lựa chọn từ.' },
                  { id: 'part6', label: 'Phần 6: Điền mệnh đề (200-230 từ)', info: '5 câu hỏi: Lựa chọn mệnh đề phù hợp nhất để hoàn thành đoạn văn.' },
                ].map((field) => (
                  <div key={field.id} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 group relative">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {field.label}
                        </label>
                        <HelpCircle className="w-3 h-3 text-slate-300 cursor-help" />
                        <div className="absolute bottom-full left-0 mb-2 w-64 p-2 bg-slate-800 text-white text-[10px] rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-20 shadow-xl">
                          {field.info}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="file"
                          id={`file-${field.id}`}
                          className="hidden"
                          accept=".pdf,image/*,.docx"
                          onChange={(e) => handleFileChange(field.id, e.target.files?.[0] || null)}
                        />
                        <label
                          htmlFor={`file-${field.id}`}
                          className="cursor-pointer px-2 py-1 rounded-md bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-all text-[10px] font-bold border border-slate-200 flex items-center gap-1"
                        >
                          <Upload className="w-3 h-3" />
                          Chọn file
                        </label>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-end gap-1">
                        <span className="text-[10px] text-slate-400">Số câu:</span>
                        <input 
                          type="number" 
                          className="w-10 h-5 text-[10px] border border-slate-200 rounded px-1 outline-none focus:border-indigo-500 text-center bg-white"
                          value={inputs[field.id as keyof ExamInputs].count1}
                          onChange={(e) => {
                            const val = parseInt(e.target.value) || 0;
                            setInputs({ ...inputs, [field.id]: { ...inputs[field.id as keyof ExamInputs], count1: val } });
                          }}
                          min={0}
                          max={40}
                        />
                      </div>
                      <div className="relative">
                        <textarea
                          placeholder="Nhập chủ đề hoặc văn bản nguồn..."
                          className="w-full h-16 p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm resize-none"
                          value={inputs[field.id as keyof ExamInputs].text1}
                          onChange={(e) => setInputs({ ...inputs, [field.id]: { ...inputs[field.id as keyof ExamInputs], text1: e.target.value } })}
                        />
                        {files[field.id] && (
                          <div className="absolute bottom-2 right-2 flex items-center gap-1.5 bg-indigo-600 text-white px-2 py-1 rounded-md text-[10px] font-medium shadow-sm">
                            File đính kèm
                            <button onClick={() => handleFileChange(field.id, null)}><X className="w-3 h-3" /></button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

                <div className="pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-bold text-slate-500 uppercase">Tổng số câu hỏi:</span>
                    <span className={cn(
                      "px-3 py-1 rounded-full text-xs font-bold",
                      (inputs.part1.count1 + inputs.part2.count1 + inputs.part3.count1 + inputs.part4.count1 + inputs.part5.count1 + inputs.part6.count1) === 40
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    )}>
                      {inputs.part1.count1 + inputs.part2.count1 + inputs.part3.count1 + inputs.part4.count1 + inputs.part5.count1 + inputs.part6.count1} / 40
                    </span>
                  </div>

                  <button
                    onClick={handleGenerate}
                    disabled={loading || (inputs.part1.count1 + inputs.part2.count1 + inputs.part3.count1 + inputs.part4.count1 + inputs.part5.count1 + inputs.part6.count1) !== 40}
                    className={cn(
                      "w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-200",
                      loading || (inputs.part1.count1 + inputs.part2.count1 + inputs.part3.count1 + inputs.part4.count1 + inputs.part5.count1 + inputs.part6.count1) !== 40
                        ? "bg-slate-100 text-slate-400 cursor-not-allowed shadow-none" 
                        : "bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98]"
                    )}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Đang tạo đề...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        Tạo đề thi ngay
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

          {/* Results Section */}
          <div className="lg:col-span-8 space-y-8">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col min-h-[600px]">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 sticky top-0 z-10">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <h2 className="font-semibold text-slate-800 uppercase tracking-wide">ĐỀ THI XEM TRƯỚC</h2>
                </div>
                {questions.length > 0 && (
                  <button
                    onClick={handleDownload}
                    disabled={downloading}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 disabled:bg-slate-400"
                  >
                    {downloading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    Tải File DOCX
                  </button>
                )}
              </div>

              <div className="flex-1 p-6 overflow-y-auto bg-slate-50/30">
                <AnimatePresence mode="wait">
                  {loading ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="h-full flex flex-col items-center justify-center text-center space-y-4 py-20"
                    >
                      <div className="relative">
                        <div className="w-16 h-16 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
                        <Sparkles className="w-6 h-6 text-indigo-600 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                      </div>
                      <div className="space-y-2">
                        <p className="text-lg font-bold text-slate-800">{loadingMessage}</p>
                        <p className="text-sm text-slate-500">Quá trình này có thể mất từ 30-60 giây...</p>
                      </div>
                    </motion.div>
                  ) : questions.length > 0 ? (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-8"
                    >
                      {questions.map((q, index) => {
                        const showHeader = getSectionHeader(q.number);
                        const prevQuestion = index > 0 ? questions[index - 1] : null;
                        const showPassage = q.passage && (!prevQuestion || prevQuestion.passage !== q.passage);

                        return (
                          <div key={q.number} className="space-y-4">
                            {showHeader && (
                              <div className="bg-indigo-50/50 border-l-4 border-indigo-500 p-4 mb-6">
                                <p className="text-sm font-bold text-indigo-900 italic leading-relaxed">
                                  {showHeader}
                                </p>
                              </div>
                            )}
                            
                            {showPassage && (
                              <div className="bg-white border border-slate-200 p-6 rounded-xl shadow-sm mb-4">
                                <div className="flex items-center gap-2 mb-3">
                                  <FileText className="w-4 h-4 text-indigo-500" />
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Văn bản đọc hiểu</span>
                                </div>
                                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-serif italic">
                                  {q.passage}
                                </p>
                              </div>
                            )}

                            <QuestionCard 
                              question={q} 
                              isEditing={editingId === q.number}
                              editForm={editForm}
                              onEdit={() => startEditing(q)}
                              onCancel={cancelEditing}
                              onSave={saveEdit}
                              onDelete={() => deleteQuestion(q.number)}
                              setEditForm={setEditForm}
                            />
                          </div>
                        );
                      })}
                    </motion.div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4 text-slate-400 py-20">
                      <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center">
                        <Send className="w-8 h-8" />
                      </div>
                      <div className="max-w-xs">
                        <p className="font-medium text-slate-600">Sẵn sàng tạo đề thi</p>
                        <p className="text-sm mt-1">Nhập thông tin bên trái và nhấn nút "Tạo đề thi ngay" để bắt đầu.</p>
                      </div>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Support and Services Section at the bottom of results */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-indigo-50/50 rounded-2xl p-6 border border-indigo-100/50 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="bg-white p-2 rounded-xl shadow-sm border border-indigo-100">
                    <HelpCircle className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-indigo-900 text-sm">Hướng dẫn tạo đề</h3>
                    <p className="text-xs text-indigo-700/80 mt-1.5 leading-relaxed">
                      Bạn có thể để trống các ô nội dung nếu muốn AI tự động chọn chủ đề phù hợp. 
                      Hệ thống sẽ dựa trên ma trận đề 2025 để đảm bảo độ bao phủ kiến thức.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dịch vụ đề xuất</h4>
                    <div className="flex gap-1">
                      <div className="w-1 h-1 rounded-full bg-slate-200" />
                      <div className="w-1 h-1 rounded-full bg-slate-200" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <a 
                      href="https://hoangquy.net/san-pham/google-meet-khong-gioi-han-60-phut/" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-3 bg-white rounded-xl border border-slate-100 hover:border-indigo-300 hover:shadow-md transition-all group"
                    >
                      <div className="bg-green-50 p-2 rounded-lg group-hover:bg-green-100 transition-colors">
                        <ImageIcon className="w-3.5 h-3.5 text-green-600" />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-700 group-hover:text-indigo-600">Google Meet Không Giới Hạn</span>
                    </a>
                    <a 
                      href="https://hoangquy.net/san-pham/google-gemini-ai-kem-dung-luong-5tb/" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-3 bg-white rounded-xl border border-slate-100 hover:border-indigo-300 hover:shadow-md transition-all group"
                    >
                      <div className="bg-indigo-50 p-2 rounded-lg group-hover:bg-indigo-100 transition-colors">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-700 group-hover:text-indigo-600">Nâng cấp Google AI Pro 5TB</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-xs text-slate-400">
            © 2026 HoangQuy.Net. Thiết kế theo định dạng đề thi THPT Quốc gia 2025 & 2026.
          </p>
        </div>
      </footer>
    </div>
  );
}

function QuestionCard({ 
  question, 
  isEditing, 
  editForm, 
  onEdit, 
  onCancel, 
  onSave, 
  onDelete,
  setEditForm 
}: { 
  question: Question; 
  isEditing: boolean;
  editForm: Question | null;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onDelete: () => void;
  setEditForm: (q: Question) => void;
}) {
  if (isEditing && editForm) {
    return (
      <div className="bg-white rounded-2xl border-2 border-indigo-500 shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="p-4 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="bg-indigo-600 text-white px-3 py-1 rounded-lg text-sm font-bold">Câu {editForm.number}</span>
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Đang chỉnh sửa</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onSave} className="p-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors">
              <Save className="w-4 h-4" />
            </button>
            <button onClick={onCancel} className="p-2 bg-slate-200 text-slate-600 rounded-lg hover:bg-slate-300 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Nội dung câu hỏi</label>
            <textarea 
              value={editForm.text}
              onChange={(e) => setEditForm({ ...editForm, text: e.target.value })}
              className="w-full p-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
              rows={3}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {['A', 'B', 'C', 'D'].map((letter) => (
              <div key={letter} className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Lựa chọn {letter}</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="radio" 
                    checked={editForm.answer === letter}
                    onChange={() => setEditForm({ ...editForm, answer: letter })}
                    className="w-4 h-4 text-indigo-600 focus:ring-indigo-500"
                  />
                  <input 
                    value={editForm.options[letter as keyof typeof editForm.options]}
                    onChange={(e) => setEditForm({ 
                      ...editForm, 
                      options: { ...editForm.options, [letter]: e.target.value } 
                    })}
                    className="flex-1 p-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Giải thích chi tiết</label>
            <textarea 
              value={editForm.explanation}
              onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
              className="w-full p-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none text-xs"
              rows={2}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all group overflow-hidden">
      <div className="p-4 border-b border-slate-50 flex items-center justify-between bg-white">
        <div className="flex items-center gap-3">
          <span className="bg-indigo-600 text-white px-3 py-1 rounded-lg text-sm font-bold shadow-sm shadow-indigo-100">Câu {question.number}</span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{question.type}</span>
          <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full text-[10px] font-bold">{question.difficulty}</span>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={onEdit} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
            <Pencil className="w-4 h-4" />
          </button>
          <button onClick={onDelete} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      <div className="p-6 space-y-6">
        <p className="text-lg font-bold text-slate-800 leading-relaxed whitespace-pre-wrap">
          {question.text}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(question.options).map(([letter, text]) => {
            const isCorrect = letter === question.answer;
            return (
              <div 
                key={letter}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border transition-all",
                  isCorrect 
                    ? "bg-green-50 border-green-200 ring-1 ring-green-200" 
                    : "bg-slate-50/50 border-slate-100"
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0",
                  isCorrect ? "bg-green-500 text-white" : "bg-white border border-slate-200 text-slate-600"
                )}>
                  {letter}
                </div>
                <p className={cn(
                  "text-sm font-medium leading-relaxed",
                  isCorrect ? "text-green-900" : "text-slate-700"
                )}>
                  {text}
                </p>
                {isCorrect && <Check className="w-4 h-4 text-green-600 ml-auto shrink-0" />}
              </div>
            );
          })}
        </div>

        <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Giải thích chi tiết</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed italic">
            {question.explanation}
          </p>
        </div>
      </div>
    </div>
  );
}
