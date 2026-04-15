import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, Star, X, AlertCircle } from 'lucide-react';
import { Appointment } from '../types';
import { db, doc, updateDoc, addDoc, collection, Timestamp, FirebaseUser } from '../firebase';

interface ReviewModalProps {
  appointment: Appointment;
  user: FirebaseUser;
  onClose: () => void;
}

export function ReviewModal({ appointment, user, onClose }: ReviewModalProps) {
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (rating === 0) { setError('Por favor, selecione uma avaliação.'); return; }
    setIsSubmitting(true);
    setError('');

    try {
      await addDoc(collection(db, 'reviews'), {
        tenantId: appointment.tenantId,
        appointmentId: appointment.id,
        patientUid: user.uid,
        patientName: isAnonymous ? 'Paciente Anônimo' : (user.displayName || 'Paciente'),
        doctorId: appointment.doctorId,
        doctorName: appointment.doctorName,
        rating,
        comment,
        isAnonymous,
        isVerified: true,
        isPublished: true,
        createdAt: Timestamp.now(),
      });

      if (appointment.id) {
        await updateDoc(doc(db, 'appointments', appointment.id), {
          reviewId: 'submitted',
        });
      }

      setIsSubmitting(false);
      setIsSubmitted(true);
    } catch (err: any) {
      setIsSubmitting(false);
      setError('Erro ao enviar avaliação. Tente novamente.');
    }
  };

  const ratingLabels: Record<number, string> = {
    1: 'Péssimo',
    2: 'Ruim',
    3: 'Regular',
    4: 'Bom',
    5: 'Excelente!',
  };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[300] flex items-center justify-center p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <motion.div
          className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
        >
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-gray-900">Avaliar consulta</h2>
              <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full">
                <X size={18} />
              </button>
            </div>

            {isSubmitted ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle size={32} className="text-green-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Avaliação enviada!</h3>
                <p className="text-gray-600 mb-6">Obrigado por avaliar sua consulta com {appointment.doctorName}.</p>
                <button onClick={onClose} className="px-8 py-3 bg-[#007e65] text-white rounded-xl font-bold hover:bg-[#006354]">
                  Fechar
                </button>
              </div>
            ) : (
              <>
                {/* Doctor Info */}
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl mb-5">
                  <div className="w-12 h-12 bg-[#007e65] rounded-xl flex items-center justify-center text-white font-bold text-lg">
                    {appointment.doctorName[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{appointment.doctorName}</p>
                    <p className="text-sm text-gray-500">{appointment.specialtyName}</p>
                  </div>
                </div>

                {/* Stars */}
                <div className="text-center mb-5">
                  <p className="text-sm font-semibold text-gray-600 mb-3">Como você avalia esta consulta?</p>
                  <div className="flex justify-center gap-2 mb-2">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        onMouseEnter={() => setHoveredRating(star)}
                        onMouseLeave={() => setHoveredRating(0)}
                        onClick={() => setRating(star)}
                        className="transition-transform hover:scale-110"
                      >
                        <Star
                          size={36}
                          className={
                            star <= (hoveredRating || rating)
                              ? 'text-yellow-400 fill-yellow-400'
                              : 'text-gray-300'
                          }
                        />
                      </button>
                    ))}
                  </div>
                  {(hoveredRating || rating) > 0 && (
                    <motion.p
                      key={hoveredRating || rating}
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-sm font-semibold text-[#007e65]"
                    >
                      {ratingLabels[hoveredRating || rating]}
                    </motion.p>
                  )}
                </div>

                {/* Comment */}
                <div className="mb-4">
                  <label className="block text-sm font-semibold text-gray-600 mb-2">Comentário (opcional)</label>
                  <textarea
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    placeholder="Conte como foi sua experiência..."
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#007e65] resize-none"
                    rows={3}
                    maxLength={500}
                  />
                  <p className="text-xs text-gray-400 text-right mt-1">{comment.length}/500</p>
                </div>

                {/* Anonymous */}
                <label className="flex items-center gap-2 cursor-pointer mb-4">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={e => setIsAnonymous(e.target.checked)}
                    className="w-4 h-4 accent-[#007e65]"
                  />
                  <span className="text-sm text-gray-600">Publicar como anônimo</span>
                </label>

                {error && (
                  <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-xl text-sm mb-4">
                    <AlertCircle size={16} />
                    {error}
                  </div>
                )}

                <button
                  onClick={handleSubmit}
                  disabled={rating === 0 || isSubmitting}
                  className="w-full py-3 bg-[#007e65] text-white rounded-xl font-bold hover:bg-[#006354] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Enviando...</>
                  ) : (
                    <>Enviar avaliação</>
                  )}
                </button>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
