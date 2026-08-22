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

export async function generateExam(
  inputs: ExamInputs,
  files: Record<string, FileData | null> = {}
): Promise<string> {
  try {
    const response = await fetch("/api/generate-exam", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ inputs, files }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg =
        errorData.error || `Yêu cầu thất bại với mã trạng thái ${response.status}`;
      if (errorMsg.includes("429") || errorMsg.toLowerCase().includes("quota")) {
        throw new Error(
          "Hết hạn mức sử dụng AI (Quota exceeded). Vui lòng thử lại sau vài phút."
        );
      }
      if (errorMsg.includes("403") || errorMsg.toLowerCase().includes("api key")) {
        throw new Error("Lỗi xác thực API Key hoặc quyền truy cập bị từ chối.");
      }
      throw new Error(errorMsg);
    }

    const data = await response.json();
    return data.text || "";
  } catch (error: any) {
    console.error("Error generating exam:", error);
    throw error;
  }
}
