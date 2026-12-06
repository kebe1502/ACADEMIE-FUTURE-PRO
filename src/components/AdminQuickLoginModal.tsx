import React, { useEffect } from 'react';
import { ShieldCheck, X, LogOut, AlertTriangle, CheckCircle2 } from 'lucide-react';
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
  description = 'Connectez-vous avec votre compte Google administrateur autorisé pour gérer les données partagées du club.',
}) => {
  const {
    loginAdminWithGoogle,
    logoutAdmin,
    isAdminChecking,
    authReady,
    firebaseUser,
    adminAuthError,
    isAdminLoggedIn,
  } = useApp();

  useEffect(() => {
    if (isOpen && isAdminLoggedIn) {
      onClose();
    }
  }, [isOpen, isAdminLoggedIn, onClose]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    const ok = await loginAdminWithGoogle();
    if (ok) {
      onClose();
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
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h3 className="text-xl font-black text-slate-900 font-serif">{title}</h3>
          <p className="text-xs text-slate-500 leading-relaxed">{description}</p>
        </div>

        <div className="space-y-4">
          {adminAuthError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{adminAuthError}</p>
                {firebaseUser && (
                  <p className="text-[11px] font-mono text-rose-600 break-all">
                    UID : {firebaseUser.uid}
                  </p>
                )}
              </div>
            </div>
          )}

          {firebaseUser && !isAdminLoggedIn && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-slate-800 truncate">
                  Connecté : {firebaseUser.email || firebaseUser.displayName}
                </p>
                <p className="text-[11px] text-slate-500">
                  Ce compte n’a pas encore les droits administrateur.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void logoutAdmin()}
                className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-bold flex items-center gap-1 flex-shrink-0 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>Changer</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isAdminChecking || !authReady}
            className="w-full py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-red-600/30 transition flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isAdminChecking || !authReady
                ? 'Vérification en cours...'
                : 'Se connecter avec Google'}
            </span>
          </button>

          <p className="text-[11px] text-center text-slate-400">
            Toutes vos modifications seront enregistrées en ligne et visibles immédiatement par tous les membres.
          </p>
        </div>
      </div>
    </div>
  );
};
