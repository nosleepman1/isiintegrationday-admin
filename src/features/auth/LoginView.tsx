import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { loginAdmin } from '@/shared/api/admin.api';
import type { StaffUser } from '@/shared/schemas/admin.schema';

interface LoginViewProps {
  onSuccess: (user: StaffUser) => void;
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const mutation = useMutation({
    mutationFn: () => loginAdmin(email.trim(), password),
    onSuccess: (data) => {
      toast.success(`Connecté en tant que ${data.user.fullName}`);
      onSuccess(data.user);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#F8F9FA] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-[#D4D8E0] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <img src="/isi-logo.png" alt="Groupe ISI" className="h-10 w-10 rounded-lg object-contain" />
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-[#041F4E] uppercase">
              <Lock className="h-3.5 w-3.5" strokeWidth={1.85} />
              Console Sécurisée Comité
            </div>
            <h1 className="text-xl font-extrabold text-[#111318]">
              ISI Keur Massar 2026
            </h1>
          </div>
        </div>
        <p className="mt-2 text-sm text-[#575A63]">
          Connectez-vous pour gérer les statistiques « J&apos;y serai ! », valider les reçus Wave, encaisser au guichet présentiel ou scanner les billets.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="mt-6 space-y-4"
        >
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block font-mono text-[11px] tracking-[0.1em] text-[#575A63] uppercase">
              Email comité
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@isi-km.sn"
              className="h-12 w-full rounded-xl border border-[#C7CDD6] bg-[#FAF9F6] px-3.5 text-base outline-none focus:border-[#041F4E] focus:bg-white sm:h-11 sm:text-sm"
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#575A63] uppercase">
              Mot de passe
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="h-12 w-full rounded-xl border border-[#C7CDD6] bg-[#FAF9F6] px-3.5 text-base outline-none focus:border-[#041F4E] focus:bg-white sm:h-11 sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="mt-2 flex h-12 w-full items-center justify-center rounded-xl bg-[#041F4E] text-sm font-bold text-white transition-[transform,background-color,opacity] duration-150 hover:bg-[#1863DC] active:scale-[0.98] disabled:opacity-60"
          >
            {mutation.isPending ? 'Vérification...' : 'Accéder à la console'}
          </button>
        </form>
      </div>
    </div>
  );
}
