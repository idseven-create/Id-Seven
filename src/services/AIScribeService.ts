import { GoogleGenAI, Type } from "@google/genai";

export interface ScribeResult {
  anamnesis: string;
  physicalExam: string;
  conduct: string;
  diagnosis: string;
}

export const AIScribeService = {
  /**
   * Processes a consultation transcript and generates a structured medical record.
   */
  processConsultation: async (transcript: string): Promise<ScribeResult> => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Você é um escriba médico altamente qualificado. 
        Abaixo está a transcrição de uma consulta médica. 
        Transforme esta conversa em um prontuário médico estruturado em português.
        
        Transcrição: "${transcript}"
        
        Responda estritamente em formato JSON.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              anamnesis: { type: Type.STRING, description: "História da doença atual e queixas." },
              physicalExam: { type: Type.STRING, description: "Achados do exame físico mencionados." },
              conduct: { type: Type.STRING, description: "Plano terapêutico e orientações." },
              diagnosis: { type: Type.STRING, description: "Hipótese diagnóstica ou CID provável." }
            },
            required: ["anamnesis", "physicalExam", "conduct", "diagnosis"]
          }
        }
      });

      return JSON.parse(response.text);
    } catch (error) {
      console.error('Error in AI Scribe:', error);
      throw new Error('Falha ao processar a consulta com IA.');
    }
  }
};
