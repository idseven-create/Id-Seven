import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Star, MessageSquare, Loader2, CheckCircle2 } from 'lucide-react';
import { db, updateDoc, doc, addDoc, collection, Timestamp, handleFirestoreError, OperationType } from '../firebase';
import { Appointment } from '../types';

interface ReviewModalProps {
  appointment: Appointment;
  onClose: () => void;
}

export function ReviewModal({ appointment, onClose }: ReviewModalProps) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) return;

    setIsSubmitting(true);
    try {
      const reviewRef = await addDoc(collection(db, 'reviews'), {
        doctorId: appointment.doctorId,
        patientUid: appointment.patientUid,
        patientName: appointment.patientName,
        rating,
        comment,
        createdAt: Timestamp.now()
      });

      await updateDoc(doc(db, 'appointments', appointment.id), {
        reviewId: reviewRef.id
      });

      setIsSuccess(true);
      setTimeout(onClose, 2000);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
        >
          {isSuccess ? (
            <div className="p-12 text-center space-y-4">
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-gray-900">Obrigado pela avaliação!</h3>
              <p className="text-sm text-gray-500">Sua opinião ajuda outros pacientes a escolherem melhor.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-gray-900">Avaliar Atendimento</h3>
                <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>

              <div className="text-center space-y-2">
                <p className="text-sm text-gray-500">Como foi sua consulta com</p>
                <p className="font-bold text-blue-600">{appointment.doctorName}?</p>
              </div>

              <div className="flex justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHover(star)}
                    onMouseLeave={() => setHover(0)}
                    className="p-1 transition-transform active:scale-90"
                  >
                    <Star 
                      size={32} 
                      className={`${
                        (hover || rating) >= star ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200'
                      } transition-colors`}
                    />
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Comentário (Opcional)</label>
                <textarea
                  className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm min-h-[100px] resize-none"
                  placeholder="Conte-nos como foi sua experiência..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || rating === 0}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSubmitting ? <Loader2 className="animate-spin" /> : <MessageSquare size={18} />}
                {isSubmitting ? 'Enviando...' : 'Enviar Avaliação'}
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
