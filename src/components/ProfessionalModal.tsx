import { X, CheckCircle2, Activity, UserPlus, ShieldCheck, Zap, Microscope, Mail, User, Phone, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState } from 'react';
import { FirebaseUser, db, doc, updateDoc, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile, UserRole } from '../types';
import { LegalModal } from './LegalModal';

interface ProfessionalModalProps {
  user: FirebaseUser | null;
  userProfile: UserProfile | null;
  onClose: () => void;
}

export function ProfessionalModal({ user, userProfile, onClose }: ProfessionalModalProps) {
  const [selectedRole, setSelectedRole] = useState<'doctor' | 'staff' | 'clinic' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  
  const [formData, setFormData] = useState({
    name: userProfile?.name || '',
    email: userProfile?.email || user?.email || '',
    phone: userProfile?.phone || '',
    document: ''
  });

  const handleRoleSelect = (role: 'doctor' | 'staff' | 'clinic') => {
    setSelectedRole(role);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      alert('Você precisa estar logado para solicitar acesso.');
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      // Update existing user document in Firestore
      await updateDoc(doc(db, 'users', user.uid), {
        ...formData,
        requestedRole: selectedRole,
        status: 'pending_approval',
        updatedAt: new Date().toISOString()
      });
      
      setSuccess(true);
    } catch (error) {
      console.error(error);
      alert('Erro ao enviar solicitação. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-white w-full max-w-2xl rounded-[2.5rem] overflow-hidden shadow-2xl relative"
      >
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 p-2 hover:bg-gray-100 rounded-full transition-colors z-10"
        >
          <X size={24} className="text-gray-400" />
        </button>

        {!success ? (
          <div className="flex flex-col md:flex-row h-full">
            <div className="md:w-1/3 bg-blue-600 p-8 text-white flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-6">
                  <Activity size={28} />
                </div>
                <h2 className="text-2xl font-bold mb-4 leading-tight">Junte-se à Elite da Saúde</h2>
                <p className="text-blue-100 text-sm leading-relaxed">
                  IDMedic é a plataforma que mais cresce no Brasil. Conecte-se com milhares de pacientes.
                </p>
              </div>
              <div className="space-y-4 mt-8">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <ShieldCheck size={16} className="text-blue-200" /> Verificado
                </div>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <Zap size={16} className="text-blue-200" /> Instantâneo
                </div>
              </div>
            </div>

            <div className="md:w-2/3 p-8 md:p-12">
              {!selectedRole ? (
                <>
                  <h3 className="text-xl font-bold text-gray-900 mb-8">Como você deseja atuar?</h3>
                  
                  <div className="space-y-4">
                    <button 
                      onClick={() => handleRoleSelect('doctor')}
                      className="w-full p-6 border-2 border-gray-100 rounded-3xl text-left hover:border-blue-600 hover:bg-blue-50 transition-all group flex items-center gap-4"
                    >
                      <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                        <UserPlus size={24} />
                      </div>
                      <div>
                        <p className="font-bold text-gray-900">Sou Médico / Especialista</p>
                        <p className="text-xs text-gray-500">Gerencie sua agenda e faça teleconsultas.</p>
                      </div>
                    </button>

                    <button 
                      onClick={() => handleRoleSelect('staff')}
                      className="w-full p-6 border-2 border-gray-100 rounded-3xl text-left hover:border-indigo-600 hover:bg-indigo-50 transition-all group flex items-center gap-4"
                    >
                      <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                        <Activity size={24} />
                      </div>
                      <div>
                        <p className="font-bold text-gray-900">Sou Staff / Recepção</p>
                        <p className="text-xs text-gray-500">Gerencie clínicas, exames e recepção.</p>
                      </div>
                    </button>

                    <button 
                      onClick={() => handleRoleSelect('clinic')}
                      className="w-full p-6 border-2 border-gray-100 rounded-3xl text-left hover:border-purple-600 hover:bg-purple-50 transition-all group flex items-center gap-4"
                    >
                      <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
                        <Microscope size={24} />
                      </div>
                      <div>
                        <p className="font-bold text-gray-900">Sou Clínica / Laboratório</p>
                        <p className="text-xs text-gray-500">Cadastre sua unidade e ofereça exames.</p>
                      </div>
                    </button>
                  </div>

                  <div className="mt-12 p-6 bg-gray-50 rounded-2xl">
                    <h4 className="text-sm font-bold text-gray-900 mb-4">Por que escolher IDMedic?</h4>
                    <ul className="space-y-3">
                      <li className="flex items-center gap-2 text-xs text-gray-600">
                        <CheckCircle2 size={14} className="text-green-500" /> Visibilidade para +1M de pacientes mensais
                      </li>
                      <li className="flex items-center gap-2 text-xs text-gray-600">
                        <CheckCircle2 size={14} className="text-green-500" /> Sistema de faturamento e Stripe integrado
                      </li>
                      <li className="flex items-center gap-2 text-xs text-gray-600">
                        <CheckCircle2 size={14} className="text-green-500" /> Prontuário eletrônico e telemedicina HD
                      </li>
                    </ul>
                  </div>
                </>
              ) : (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                  <button 
                    onClick={() => setSelectedRole(null)}
                    className="text-sm text-blue-600 font-medium hover:underline mb-6 flex items-center gap-1"
                  >
                    ← Voltar
                  </button>
                  
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Solicitar Acesso</h3>
                  <p className="text-sm text-gray-500 mb-8">
                    Preencha seus dados para receber o acesso à plataforma.
                  </p>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <User size={18} className="text-gray-400" />
                      </div>
                      <input
                        type="text"
                        placeholder={selectedRole === 'clinic' ? "Nome da Clínica/Laboratório" : "Nome Completo"}
                        required
                        className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                      />
                    </div>

                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Mail size={18} className="text-gray-400" />
                      </div>
                      <input
                        type="email"
                        placeholder="E-mail Profissional"
                        required
                        className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all"
                        value={formData.email}
                        onChange={(e) => setFormData({...formData, email: e.target.value})}
                      />
                    </div>

                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Phone size={18} className="text-gray-400" />
                      </div>
                      <input
                        type="tel"
                        placeholder="WhatsApp / Telefone"
                        required
                        className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all"
                        value={formData.phone}
                        onChange={(e) => setFormData({...formData, phone: e.target.value})}
                      />
                    </div>

                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <FileText size={18} className="text-gray-400" />
                      </div>
                      <input
                        type="text"
                        placeholder={selectedRole === 'doctor' ? "CRM" : selectedRole === 'clinic' ? "CNPJ" : "CPF"}
                        required
                        className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all"
                        value={formData.document}
                        onChange={(e) => setFormData({...formData, document: e.target.value})}
                      />
                    </div>

                    <div className="flex items-start gap-3 mt-4">
                      <input
                        type="checkbox"
                        id="lgpd-consent"
                        required
                        className="mt-1 w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <label htmlFor="lgpd-consent" className="text-xs text-gray-600 leading-relaxed">
                        Concordo com os <button type="button" onClick={() => setLegalModal('terms')} className="text-blue-600 hover:underline">Termos de Uso</button> e <button type="button" onClick={() => setLegalModal('privacy')} className="text-blue-600 hover:underline">Política de Privacidade</button>. Autorizo o tratamento dos meus dados pessoais conforme a Lei Geral de Proteção de Dados (LGPD) para fins de cadastro e comunicação.
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-4 mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50"
                    >
                      {isSubmitting ? 'Enviando...' : 'Solicitar Acesso'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-12 text-center">
            <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 size={40} />
            </div>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Solicitação Enviada!</h2>
            <p className="text-gray-600 mb-8 max-w-md mx-auto">
              Sua solicitação foi recebida com sucesso. Nossa equipe fará a validação dos dados e você receberá um e-mail com o <strong>link, login e senha</strong> para acessar sua área específica.
            </p>
            <button 
              onClick={onClose}
              className="bg-gray-900 text-white px-8 py-3 rounded-xl font-bold hover:bg-black transition-all"
            >
              Entendido
            </button>
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {legalModal && (
          <LegalModal 
            type={legalModal} 
            onClose={() => setLegalModal(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}
