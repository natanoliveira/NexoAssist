import { CheckIcon } from 'lucide-react';
import { NexoMark } from '@/components/brand/nexo-mark';

const STATS = [
  { value: '8 s', label: 'primeira resposta, em média' },
  { value: '72%', label: 'resolvidos sem fila' },
  { value: '6', label: 'analistas online agora' },
];

export function Showcase() {
  return (
    <aside className="hidden w-[55%] flex-col justify-between bg-ink px-16 pt-10 pb-12 text-white lg:flex">
      <div className="flex items-center gap-2.5 text-[17px] font-bold tracking-tight">
        <NexoMark className="size-5" />
        Nexo Assist
      </div>

      <div className="flex max-w-xl flex-col gap-4">
        <p className="text-xs font-medium tracking-[0.08em] text-white/60 uppercase">Service desk de TI da Nexo</p>
        <h2 className="font-heading text-[44px] font-semibold leading-[1.08] tracking-tight">Seu problema de TI, resolvido em uma conversa.</h2>
        <p className="text-base text-white/70">
          Descreva o que está acontecendo. O assistente consulta seus chamados, busca na central de ajuda e chama um analista quando precisa.
        </p>

        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="self-end rounded-2xl rounded-br-sm bg-white/10 px-3.5 py-2.5">Meu notebook não conecta na VPN. Erro 809.</p>
          <div className="flex flex-col gap-1.5">
            <p className="font-semibold">Nexo Assist</p>
            <p className="flex items-center gap-1.5 text-xs text-white/60">
              <CheckIcon className="size-3 text-success" aria-hidden />
              consultou seus chamados · criou um chamado
            </p>
            <p>Pronto: abri o chamado com prioridade alta. Um analista fala com você em até 4 horas úteis.</p>
            <p className="mt-1 flex items-center gap-2.5 rounded-lg bg-white/5 px-3 py-2.5 text-sm">
              <span className="font-mono">INC-20517</span>
              <span className="text-white/60">Rede e VPN · Alta · até 13h43</span>
            </p>
          </div>
        </div>
      </div>

      <dl className="flex gap-12">
        {STATS.map((s) => (
          <div key={s.label}>
            <dt className="sr-only">{s.label}</dt>
            <dd className="font-heading text-[32px] font-semibold">{s.value}</dd>
            <dd className="text-sm text-white/60" aria-hidden>
              {s.label}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
