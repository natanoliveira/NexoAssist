'use client';

import { LogOutIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { logout } from '@/app/(auth)/login/actions';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

export function LogoutButton({ className, iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger asChild>
        {iconOnly ? (
          <Button variant="ghost" size="icon" className={className} aria-label="Sair">
            <LogOutIcon />
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className={className}>
            <LogOutIcon data-icon="inline-start" />
            Sair
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Sair do Nexo Assist?</AlertDialogTitle>
          <AlertDialogDescription>Sua conversa fica salva e você continua de onde parou quando entrar de novo.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Continuar aqui</AlertDialogCancel>
          {/* Botão comum, não AlertDialogAction: o diálogo fica aberto com o spinner até o redirecionamento. */}
          <Button disabled={pending} onClick={() =>
              startTransition(async () => {
                // Espera mínima para o spinner aparecer antes do redirecionamento.
                await new Promise((resolve) => setTimeout(resolve, 2000));
                await logout();
              })
            }>
            {pending && <Spinner data-icon="inline-start" />}
            {pending ? 'Saindo…' : 'Sair'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
