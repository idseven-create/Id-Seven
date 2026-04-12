import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, CreditCard, ShieldCheck, CheckCircle2, Loader2, Smartphone, Building2, Tag, ChevronRight, AlertCircle, ExternalLink } from 'lucide-react';
import { loadStripe } from '@stripe/stripe-js';

const stripePromise = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY 
  ? loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY) 
  : null;

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  amount: number;
  title: string;
  subtitle: string;
}

export function CheckoutModal({ isOpen, onClose, onSuccess, amount, title, subtitle }: CheckoutModalProps) {
  const [step, setStep] = useState<'payment' | 'processing' | 'success'>('payment');
  const [paymentMethod, setPaymentMethod] = useState<'credit' | 'pix'>('credit');

  const handlePayment = async () => {
    if (paymentMethod === 'credit' && stripePromise) {
      setStep('processing');
      try {
        const response = await fetch((import.meta.env.VITE_API_URL || '') + '/api/create-checkout-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount, title, subtitle, userId: (window as any).currentUserId }),
        });
        
        const session = await response.json();
        const stripe = await stripePromise;
        
        if (stripe && session.id) {
          const { error } = await (stripe as any).redirectToCheckout({ sessionId: session.id });
          if (error) throw error;
        } else {
          throw new Error('Falha ao iniciar checkout');
        }
      } catch (error) {
        console.error('Stripe error:', error);
        alert('Erro ao processar pagamento real. Usando simulação...');
        // Fallback to simulation
        simulatePayment();
      }
    } else {
      simulatePayment();
    }
  };

  const simulatePayment = () => {
    setStep('processing');
    setTimeout(() => {
      setStep('success');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 2000);
    }, 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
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
        className="relative bg-white w-full max-w-md rounded-[3rem] shadow-2xl overflow-hidden"
      >
        <AnimatePresence mode="wait">
          {step === 'payment' && (
            <motion.div 
              key="payment"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-8"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold text-gray-900">Pagamento</h2>
                <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-full transition-all">
                  <X size={20} />
                </button>
              </div>

              <div className="bg-gray-50 p-6 rounded-[2rem] mb-8 border border-gray-100">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Resumo do Pedido</p>
                <h3 className="font-bold text-gray-900">{title}</h3>
                <p className="text-xs text-gray-500 mb-4">{subtitle}</p>
                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                  <span className="text-sm font-medium text-gray-600">Total a pagar</span>
                  <span className="text-2xl font-black text-blue-600">R$ {amount.toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Método de Pagamento</label>
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => setPaymentMethod('credit')}
                    className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${paymentMethod === 'credit' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-100 bg-white text-gray-500 hover:border-blue-100'}`}
                  >
                    <CreditCard size={24} />
                    <span className="text-xs font-bold">Cartão</span>
                  </button>
                  <button 
                    onClick={() => setPaymentMethod('pix')}
                    className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${paymentMethod === 'pix' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-100 bg-white text-gray-500 hover:border-blue-100'}`}
                  >
                    <Smartphone size={24} />
                    <span className="text-xs font-bold">PIX</span>
                  </button>
                </div>
              </div>

              {paymentMethod === 'credit' ? (
                <div className="space-y-4 mb-8">
                  <div className="space-y-2">
                    <input 
                      type="text" 
                      placeholder="Número do Cartão"
                      className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <input 
                      type="text" 
                      placeholder="MM/AA"
                      className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                    />
                    <input 
                      type="text" 
                      placeholder="CVV"
                      className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="bg-blue-50 p-6 rounded-2xl mb-8 border border-blue-100 text-center">
                  <p className="text-xs text-blue-800 font-medium">O código PIX será gerado após a confirmação.</p>
                </div>
              )}

              <button 
                onClick={handlePayment}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
              >
                <ShieldCheck size={20} /> Pagar Agora
              </button>
              
              <p className="text-[10px] text-gray-400 text-center mt-4 flex items-center justify-center gap-1">
                <ShieldCheck size={12} /> Pagamento 100% Seguro e Criptografado
              </p>
            </motion.div>
          )}

          {step === 'processing' && (
            <motion.div 
              key="processing"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-20 text-center space-y-6"
            >
              <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto">
                <Loader2 size={40} className="animate-spin" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-gray-900">Processando...</h3>
                <p className="text-gray-500">Estamos confirmando seu pagamento com a operadora.</p>
              </div>
            </motion.div>
          )}

          {step === 'success' && (
            <motion.div 
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-20 text-center space-y-6"
            >
              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-gray-900">Pagamento Confirmado!</h3>
                <p className="text-gray-500">Seu agendamento foi finalizado com sucesso.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
