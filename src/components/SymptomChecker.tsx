import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bot, Send, Loader2, AlertCircle, ChevronRight, Activity, Stethoscope } from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";

interface SymptomCheckerProps {
  onClose: () => void;
  onSuggestSpecialty: (specialty: string) => void;
}

interface AnalysisResult {
  summary: string;
  suggestedSpecialties: string[];
  urgency: 'low' | 'medium' | 'high';
  disclaimer: string;
}

export function SymptomChecker({ onClose, onSuggestSpecialty }: SymptomCheckerProps) {
  const [symptoms, setSymptoms] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const analyzeSymptoms = async () => {
    if (!symptoms.trim()) return;
    
    setIsAnalyzing(true);
    setError(null);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analise os seguintes sintomas relatados por um paciente e sugira as especialidades médicas mais adequadas. 
        Sintomas: "${symptoms}"
        
        Responda em formato JSON estruturado.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: "Um breve resumo da análise dos sintomas." },
              suggestedSpecialties: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "Lista de especialidades médicas recomendadas."
              },
              urgency: { 
                type: Type.STRING, 
                enum: ["low", "medium", "high"],
                description: "Nível de urgência sugerido."
              },
              disclaimer: { type: Type.STRING, description: "Aviso legal de que isso não substitui uma consulta médica." }
            },
            required: ["summary", "suggestedSpecialties", "urgency", "disclaimer"]
          }
        }
      });

      const data = JSON.parse(response.text);
      setResult(data);
    } catch (err) {
      console.error('Error analyzing symptoms:', err);
      setError('Desculpe, ocorreu um erro ao analisar seus sintomas. Por favor, tente novamente.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/60 backdrop-blur-md"
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center">
                <Bot size={28} />
              </div>
              <div>
                <h3 className="text-xl font-bold">Triagem Inteligente</h3>
                <p className="text-xs text-blue-100">IA de pré-análise de sintomas</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-all">
              <X size={24} />
            </button>
          </div>

          <div className="flex-grow overflow-y-auto p-8 space-y-8">
            {!result ? (
              <div className="space-y-6">
                <div className="bg-blue-50 p-6 rounded-[2rem] border border-blue-100">
                  <p className="text-sm text-blue-800 leading-relaxed">
                    Olá! Eu sou a assistente virtual do IDMedic. Descreva o que você está sentindo com o máximo de detalhes possível (ex: "dor de cabeça forte há 2 dias, sensibilidade à luz").
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Seus Sintomas</label>
                  <textarea
                    className="w-full p-6 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-[2rem] text-sm min-h-[150px] resize-none leading-relaxed"
                    placeholder="Ex: Estou com uma dor persistente no peito que piora ao respirar fundo..."
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                  />
                </div>

                {error && (
                  <div className="flex items-center gap-3 p-4 bg-red-50 text-red-600 rounded-2xl text-sm">
                    <AlertCircle size={18} />
                    {error}
                  </div>
                )}

                <button
                  onClick={analyzeSymptoms}
                  disabled={isAnalyzing || !symptoms.trim()}
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Analisando Sintomas...
                    </>
                  ) : (
                    <>
                      <Send size={20} />
                      Iniciar Triagem
                    </>
                  )}
                </button>
              </div>
            ) : (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                    <Activity size={14} /> Resumo da Análise
                  </div>
                  <div className="p-6 bg-gray-50 rounded-[2rem] text-sm text-gray-700 leading-relaxed">
                    {result.summary}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                    <Stethoscope size={14} /> Especialidades Recomendadas
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {result.suggestedSpecialties.map((spec, i) => (
                      <button
                        key={i}
                        onClick={() => onSuggestSpecialty(spec)}
                        className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-2xl hover:border-blue-500 hover:shadow-md transition-all group"
                      >
                        <span className="text-sm font-bold text-gray-900">{spec}</span>
                        <ChevronRight size={16} className="text-gray-300 group-hover:text-blue-500" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-6 rounded-[2rem] flex items-start gap-4 ${
                  result.urgency === 'high' ? 'bg-red-50 text-red-800 border border-red-100' :
                  result.urgency === 'medium' ? 'bg-amber-50 text-amber-800 border border-amber-100' :
                  'bg-green-50 text-green-800 border border-green-100'
                }`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    result.urgency === 'high' ? 'bg-red-600 text-white' :
                    result.urgency === 'medium' ? 'bg-amber-500 text-white' :
                    'bg-green-600 text-white'
                  }`}>
                    <AlertCircle size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm uppercase tracking-tight">
                      Urgência Sugerida: {
                        result.urgency === 'high' ? 'Alta - Procure um pronto-socorro' :
                        result.urgency === 'medium' ? 'Média - Agende uma consulta em breve' :
                        'Baixa - Acompanhamento de rotina'
                      }
                    </h4>
                    <p className="text-xs mt-1 opacity-80">{result.disclaimer}</p>
                  </div>
                </div>

                <button
                  onClick={() => setResult(null)}
                  className="w-full py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                >
                  Nova Análise
                </button>
              </motion.div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
