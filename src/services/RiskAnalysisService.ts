import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, MedicalRecord } from "../types";

export interface PatientRiskProfile {
  patientUid: string;
  patientName: string;
  riskScore: number; // 0-100
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  factors: string[];
  recommendations: string[];
  lastAnalysis: any;
}

export const RiskAnalysisService = {
  /**
   * Analyzes a patient's risk based on their profile and medical history.
   */
  analyzePatientRisk: async (
    patient: UserProfile,
    records: MedicalRecord[]
  ): Promise<PatientRiskProfile> => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Você é um especialista em medicina preventiva e análise de dados de saúde. 
        Analise o perfil do paciente e seu histórico de consultas para determinar o risco de complicações de saúde ou desenvolvimento de doenças crônicas.
        
        Paciente: ${JSON.stringify(patient)}
        Histórico de Consultas: ${JSON.stringify(records.map(r => ({ date: r.date, diagnosis: r.diagnosis, conduct: r.conduct })))}
        
        Considere idade, diagnósticos recorrentes e condutas anteriores.
        Responda estritamente em formato JSON.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskScore: { type: Type.NUMBER },
              riskLevel: { type: Type.STRING, enum: ["low", "medium", "high", "critical"] },
              factors: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendations: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["riskScore", "riskLevel", "factors", "recommendations"]
          }
        }
      });

      const result = JSON.parse(response.text);
      return {
        patientUid: patient.uid,
        patientName: patient.name,
        ...result,
        lastAnalysis: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error in Risk Analysis Service:', error);
      throw error;
    }
  }
};
