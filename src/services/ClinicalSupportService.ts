import { GoogleGenAI, Type } from "@google/genai";

export interface ClinicalAlert {
  type: 'warning' | 'info' | 'critical';
  message: string;
  suggestion?: string;
}

export interface CDSResult {
  alerts: ClinicalAlert[];
  recommendations: string[];
}

export const ClinicalSupportService = {
  /**
   * Analyzes a prescription and medical notes for safety and efficacy.
   */
  analyzeSafety: async (
    medications: { name: string; dosage: string }[],
    anamnesis: string,
    patientHistory?: string
  ): Promise<CDSResult> => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Você é um especialista em farmacologia e suporte à decisão clínica. 
        Analise a seguinte prescrição e contexto clínico para identificar interações medicamentosas, contraindicações ou sugestões de melhoria baseadas em evidências.
        
        Medicamentos Prescritos: ${JSON.stringify(medications)}
        Anamnese Atual: "${anamnesis}"
        Histórico do Paciente: "${patientHistory || 'Não informado'}"
        
        Responda estritamente em formato JSON.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              alerts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING, enum: ["warning", "info", "critical"] },
                    message: { type: Type.STRING },
                    suggestion: { type: Type.STRING }
                  },
                  required: ["type", "message"]
                }
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["alerts", "recommendations"]
          }
        }
      });

      return JSON.parse(response.text);
    } catch (error) {
      console.error('Error in CDS Service:', error);
      return { alerts: [], recommendations: [] };
    }
  }
};
