import { CheckCircle, Star, Building2, Users, Zap, Shield } from 'lucide-react';
import { SAAS_PLANS } from '../constants';
import { cn } from '../lib/utils';
import { useState } from 'react';

interface PricingSectionProps {
  onNavigate: (view: string) => void;
  onPayment: (amount: number, title: string, subtitle: string, onSuccess: () => void) => void;
  user: any;
  userProfile: any;
}

export function PricingSection({ onNavigate, onPayment, user, userProfile }: PricingSectionProps) {
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');

  return (
    <div className="bg-white min-h-screen">
      {/* Hero */}
      <div className="bg-gradient-to-br from-gray-900 to-[#004d40] py-20 px-4 text-center">
        <div className="inline-flex items-center gap-2 bg-white/10 text-white px-4 py-2 rounded-full text-sm font-medium mb-6">
          <Building2 size={16} />
          Planos para clínicas e profissionais
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4">
          Escolha o plano ideal<br />para sua clínica
        </h1>
        <p className="text-white/80 text-lg max-w-2xl mx-auto mb-8">
          Comece grátis por 14 dias. Sem cartão de crédito. Cancele quando quiser.
        </p>

        {/* Billing Toggle */}
        <div className="inline-flex items-center bg-white/10 rounded-full p-1">
          <button
            onClick={() => setBilling('monthly')}
            className={cn('px-5 py-2.5 rounded-full text-sm font-semibold transition-all', billing === 'monthly' ? 'bg-white text-gray-900' : 'text-white')}
          >
            Mensal
          </button>
          <button
            onClick={() => setBilling('yearly')}
            className={cn('px-5 py-2.5 rounded-full text-sm font-semibold transition-all flex items-center gap-2', billing === 'yearly' ? 'bg-white text-gray-900' : 'text-white')}
          >
            Anual
            <span className="bg-green-400 text-green-900 text-xs font-bold px-2 py-0.5 rounded-full">-2 meses</span>
          </button>
        </div>
      </div>

      {/* Plans */}
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="grid md:grid-cols-3 gap-8">
          {SAAS_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                'relative rounded-2xl border-2 overflow-hidden flex flex-col',
                plan.badge
                  ? 'border-[#007e65] shadow-2xl shadow-teal-100'
                  : 'border-gray-200 shadow-lg'
              )}
            >
              {plan.badge && (
                <div className="bg-[#007e65] text-white text-xs font-bold text-center py-2 tracking-wider">
                  ⭐ {plan.badge}
                </div>
              )}

              {/* Plan Header */}
              <div className={`p-6 bg-gradient-to-br ${plan.color} text-white`}>
                <h3 className="text-2xl font-extrabold mb-1">{plan.name}</h3>
                <p className="text-white/80 text-sm mb-4">{plan.description}</p>
                <div className="flex items-end gap-1">
                  <span className="text-sm font-medium text-white/80">R$</span>
                  <span className="text-5xl font-black">
                    {billing === 'yearly' ? Math.round(plan.yearlyPrice / 12) : plan.price}
                  </span>
                  <span className="text-white/80 text-sm mb-1">/mês</span>
                </div>
                {billing === 'yearly' && (
                  <p className="text-white/70 text-xs mt-1">
                    R$ {plan.yearlyPrice.toLocaleString('pt-BR')}/ano — economize R$ {(plan.price * 12 - plan.yearlyPrice).toLocaleString('pt-BR')}
                  </p>
                )}
              </div>

              {/* Features */}
              <div className="p-6 flex-1 flex flex-col">
                <div className="space-y-3 mb-6 flex-1">
                  {plan.features.map((feature, i) => (
                    <div key={i} className="flex items-start gap-2.5">
                      <CheckCircle size={16} className="text-green-500 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-gray-700">{feature}</span>
                    </div>
                  ))}
                  {plan.notIncluded.map((feature, i) => (
                    <div key={i} className="flex items-start gap-2.5 opacity-40">
                      <div className="w-4 h-4 rounded-full border-2 border-gray-300 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-gray-500 line-through">{feature}</span>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => {
                    if (plan.id === 'enterprise') {
                      window.open('mailto:vendas@idmedic.com.br?subject=Plano Enterprise', '_blank');
                    } else {
                      const amount = billing === 'yearly' ? plan.yearlyPrice : plan.price;
                      onPayment(amount, `Plano ${plan.name}`, `IDMedic ${billing === 'yearly' ? 'Anual' : 'Mensal'}`, () => {});
                    }
                  }}
                  className={cn(
                    'w-full py-3.5 rounded-xl font-bold text-base transition-all',
                    plan.badge
                      ? 'bg-[#007e65] text-white hover:bg-[#006354] shadow-lg'
                      : 'bg-gray-900 text-white hover:bg-gray-800'
                  )}
                >
                  {plan.id === 'enterprise' ? 'Falar com vendas' : 'Começar agora'}
                </button>
                <p className="text-xs text-gray-400 text-center mt-2">14 dias grátis • Sem cartão necessário</p>
              </div>
            </div>
          ))}
        </div>

        {/* FAQ */}
        <div className="mt-20">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">Perguntas frequentes</h2>
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {[
              { q: 'Posso cancelar minha assinatura a qualquer momento?', a: 'Sim! Você pode cancelar quando quiser, sem multas ou burocracia.' },
              { q: 'Existe um período de teste gratuito?', a: 'Sim, todos os planos têm 14 dias de teste gratuito, sem necessidade de cartão de crédito.' },
              { q: 'Como funciona a migração de dados?', a: 'Nossa equipe auxilia gratuitamente na migração de dados do seu sistema atual.' },
              { q: 'Os dados dos pacientes ficam seguros?', a: 'Sim. Seguimos todas as normas da LGPD e CFM. Dados criptografados e armazenados no Brasil.' },
              { q: 'Posso ter múltiplas unidades no mesmo plano?', a: 'O plano Pro suporta até 3 unidades. O Enterprise não tem limite.' },
              { q: 'Vocês integram com outros sistemas?', a: 'Sim, integramos com sistemas de faturamento, laboratórios, RNDS e sistemas de prontuário via API.' },
            ].map((item, i) => (
              <div key={i} className="p-5 bg-gray-50 rounded-xl border border-gray-100">
                <h4 className="font-bold text-gray-900 mb-2">{item.q}</h4>
                <p className="text-gray-600 text-sm">{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Trust Badges */}
        <div className="mt-16 text-center">
          <p className="text-gray-500 text-sm mb-6">Mais de 5.000 clínicas confiam no IDMedic</p>
          <div className="flex flex-wrap justify-center gap-8 text-gray-400">
            {[
              { icon: Shield, text: 'LGPD Compliant' },
              { icon: CheckCircle, text: 'Certificado CFM' },
              { icon: Zap, text: '99.9% Uptime' },
              { icon: Users, text: 'Suporte Humano' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <item.icon size={18} className="text-[#007e65]" />
                <span className="text-sm font-medium text-gray-600">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
