import { X, Shield, Scale, FileText, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';

interface LegalModalProps {
  type: 'terms' | 'privacy';
  onClose: () => void;
}

export function LegalModal({ type, onClose }: LegalModalProps) {
  const content = type === 'terms' ? {
    title: 'Termos de Uso',
    icon: <Scale className="text-blue-600" size={24} />,
    sections: [
      {
        title: '1. Aceitação dos Termos',
        text: 'Ao acessar o IDMedic, você concorda em cumprir estes termos de serviço, todas as leis e regulamentos aplicáveis.'
      },
      {
        title: '2. Uso do Serviço',
        text: 'O IDMedic é uma plataforma de conexão entre pacientes e profissionais de saúde. Não nos responsabilizamos por diagnósticos ou tratamentos realizados fora da plataforma.'
      },
      {
        title: '3. Agendamentos e Cancelamentos',
        text: 'Agendamentos podem ser cancelados com até 24h de antecedência para reembolso integral. Cancelamentos tardios podem estar sujeitos a taxas.'
      },
      {
        title: '4. Telemedicina',
        text: 'As consultas por vídeo seguem as normas do Conselho Federal de Medicina. O paciente deve garantir um ambiente privado e conexão estável.'
      }
    ]
  } : {
    title: 'Política de Privacidade (LGPD)',
    icon: <Shield className="text-green-600" size={24} />,
    sections: [
      {
        title: '1. Coleta de Dados',
        text: 'Coletamos nome, e-mail, telefone e histórico de saúde estritamente para fins de atendimento médico e agendamento.'
      },
      {
        title: '2. Segurança dos Dados',
        text: 'Seus dados são criptografados em repouso e em trânsito. Prontuários médicos são protegidos por sigilo profissional e criptografia SHA-256.'
      },
      {
        title: '3. Compartilhamento',
        text: 'Não compartilhamos seus dados com terceiros para fins de marketing. Seus dados são visíveis apenas para você e o médico agendado.'
      },
      {
        title: '4. Seus Direitos',
        text: 'Conforme a LGPD, você tem direito a solicitar a exportação ou exclusão definitiva de seus dados a qualquer momento.'
      }
    ]
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl shadow-sm flex items-center justify-center">
              {content.icon}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{content.title}</h2>
              <p className="text-xs text-gray-500 font-bold uppercase tracking-widest mt-1">Última atualização: Abril 2026</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white rounded-full transition-all text-gray-400 hover:text-gray-600 shadow-sm"
          >
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8 space-y-8">
          {content.sections.map((section, i) => (
            <div key={i} className="space-y-3">
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <CheckCircle2 className="text-blue-500" size={18} />
                {section.title}
              </h3>
              <p className="text-gray-600 leading-relaxed">
                {section.text}
              </p>
            </div>
          ))}
          
          <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100">
            <div className="flex gap-4">
              <FileText className="text-blue-600 shrink-0" size={24} />
              <div>
                <p className="text-sm font-bold text-blue-900 mb-1">Dúvidas sobre seus dados?</p>
                <p className="text-xs text-blue-700 leading-relaxed">
                  Entre em contato com nosso Encarregado de Dados (DPO) através do e-mail: dpo@idmedic.com.br
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-8 border-t border-gray-100 bg-gray-50/50 flex justify-end">
          <button 
            onClick={onClose}
            className="bg-gray-900 text-white px-8 py-3 rounded-2xl font-bold hover:bg-black transition-all shadow-lg active:scale-95"
          >
            Entendi e Aceito
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
