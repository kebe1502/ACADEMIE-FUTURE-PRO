import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff, X, KeyRound } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface AdminQuickLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
}

export const AdminQuickLoginModal: React.FC<AdminQuickLoginModalProps> = ({
  isOpen,
  onClose,
  title = 'Connexion Administrateur',
  description = 'Accédez aux fonctions de gestion (ajout et suppression de membres, photos, staff).',
}) => {
  const { loginAdmin, claimAdminPassword, adminAuthStatus, refreshAdminAuthStatus } = useApp();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      void refreshAdminAuthStatus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const needsInitialSetup = !adminAuthStatus.loading && !adminAuthStatus.configured && !adminAuthStatus.claimed;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = password.trim();
    if (!cleaned) {
      setError('Veuillez saisir votre mot de passe.');
      return;
    }

    if (needsInitialSetup) {
      if (cleaned.length < 6) {
        setError('Le mot de passe doit contenir au moins 6 caractères.');
        return;
      }
      if (cleaned !== confirmPassword.trim()) {
        setError('Les deux mots de passe ne correspondent pas.');
        return;
      }
      setIsSubmitting(true);
      const success = await claimAdminPassword(cleaned);
      setIsSubmitting(false);
      if (success) {
        setPassword('');
        setConfirmPassword('');
        setError('');
        onClose();
      } else {
        setError('Impossible de définir le mot de passe administrateur.');
      }
      return;
    }

    setIsSubmitting(true);
    const success = await loginAdmin(cleaned);
    setIsSubmitting(false);
    if (success) {
      setPassword('');
      setError('');
      onClose();
    } else {
      setError('Mot de passe administrateur incorrect.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="relative max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-2 rounded-xl bg-slate-100 text-slate-400 hover:text-slate-600 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-600 flex items-center justify-center mx-auto shadow-inner">
            {needsInitialSetup ? <KeyRound className="w-7 h-7" /> : <ShieldCheck className="w-7 h-7" />}
          </div>
          <h3 className="text-xl font-black text-slate-900 font-serif">
            {needsInitialSetup ? 'Initialiser l’accès Administrateur' : title}
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            {needsInitialSetup
              ? 'Définissez votre mot de passe administrateur (vérifié uniquement côté serveur).'
              : description}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {needsInitialSetup ? 'Choisissez un mot de passe (min. 6 caractères)' : 'Mot de passe administrateur'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoFocus
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder={needsInitialSetup ? 'Nouveau mot de passe...' : 'Entrez le mot de passe...'}
                className="w-full pl-9 pr-10 py-3 rounded-xl bg-slate-100 border-none text-xs text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-red-500 outline-none font-medium"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {needsInitialSetup && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Confirmer le mot de passe
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={e => {
                  setConfirmPassword(e.target.value);
                  setError('');
                }}
                placeholder="Répétez le mot de passe..."
                className="w-full px-3.5 py-3 rounded-xl bg-slate-100 border-none text-xs text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-red-500 outline-none font-medium"
              />
            </div>
          )}

          {error && <p className="text-xs font-semibold text-rose-500">{error}</p>}

          <button
            type="submit"
            disabled={isSubmitting || adminAuthStatus.loading}
            className="w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-red-600/30 transition cursor-pointer"
          >
            {isSubmitting
              ? 'Vérification en cours...'
              : needsInitialSetup
              ? 'Enregistrer et activer l’accès'
              : 'Déverrouiller l’accès Administrateur'}
          </button>
        </form>
      </div>
    </div>
  );
};
