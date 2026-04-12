import { useState } from 'react';
import { motion } from 'motion/react';
import { CreditCard, Lock, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface PaymentFormProps {
  amount: number;
  onSuccess: () => void;
  onCancel: () => void;
}

export function PaymentForm({ amount, onSuccess, onCancel }: PaymentFormProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setError(null);

    // Simulate Stripe payment processing
    setTimeout(() => {
      setIsProcessing(false);
      setIsSuccess(true);
      setTimeout(onSuccess, 1500);
    }, 2000);
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h3 className="text-xl font-bold text-gray-900">Pagamento Seguro</h3>
        <p className="text-sm text-gray-500">Valor da consulta: <span className="font-bold text-blue-600">R$ {amount}</span></p>
      </div>

      <form onSubmit={handlePayment} className="space-y-4">
        <div className="space-y-4">
          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Número do Cartão</label>
              <div className="flex items-center gap-2 bg-white p-3 rounded-xl border border-gray-200">
                <CreditCard size={18} className="text-gray-400" />
                <input 
                  type="text" 
                  placeholder="0000 0000 0000 0000" 
                  className="bg-transparent border-none focus:ring-0 text-sm w-full"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Validade</label>
                <input 
                  type="text" 
                  placeholder="MM/AA" 
                  className="bg-white p-3 rounded-xl border border-gray-200 text-sm w-full focus:ring-2 focus:ring-blue-500 border-none"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">CVC</label>
                <input 
                  type="text" 
                  placeholder="123" 
                  className="bg-white p-3 rounded-xl border border-gray-200 text-sm w-full focus:ring-2 focus:ring-blue-500 border-none"
                  required
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-[10px] text-gray-400 font-medium uppercase tracking-widest">
            <Lock size={12} /> Pagamento processado com segurança via Stripe
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle size={14} /> {error}
          </div>
        )}

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-6 py-4 text-sm font-bold text-gray-500 hover:text-gray-700 transition-all"
          >
            Voltar
          </button>
          <button
            type="submit"
            disabled={isProcessing || isSuccess}
            className={`flex-[2] py-4 rounded-2xl font-bold transition-all shadow-lg flex items-center justify-center gap-2 ${
              isSuccess 
                ? 'bg-green-600 text-white shadow-green-100' 
                : 'bg-blue-600 text-white shadow-blue-100 hover:bg-blue-700'
            }`}
          >
            {isProcessing ? (
              <Loader2 className="animate-spin" size={20} />
            ) : isSuccess ? (
              <CheckCircle2 size={20} />
            ) : (
              `Pagar R$ ${amount}`
            )}
            {isProcessing ? 'Processando...' : isSuccess ? 'Pago com Sucesso!' : ''}
          </button>
        </div>
      </form>
    </div>
  );
}
