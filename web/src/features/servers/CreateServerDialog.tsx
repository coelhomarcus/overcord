import { ArrowLeftIcon, CaretRightIcon, LinkIcon, PlusCircleIcon } from '@/shared/ui/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/shared/ui/primitives/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/primitives/dialog';
import { Input } from '@/shared/ui/primitives/input';
import { Label } from '@/shared/ui/primitives/label';
import { describeApiError } from '@/shared/api/errorText';
import { ROUTES } from '@/shared/lib/routes';
import { useRoomState } from '@/state/RoomContext';
import { acceptInviteLink, createServer } from './serversApi';
import { parseInviteCode } from './inviteCode';

type Step = 'choose' | 'create' | 'join';

/** Discord's "Add a server": create one from the template, or join one with
 * an invite link. */
export function CreateServerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const state = useRoomState('me');
  const [step, setStep] = useState<Step>('choose');
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    onOpenChange(false);
    setStep('choose'); setName(''); setLink(''); setError(null);
  }

  async function submitCreate() {
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true); setError(null);
    try {
      const { server, channelId } = await createServer(trimmed);
      close();
      navigate(ROUTES.channel(server.id, channelId));
    } catch (err) {
      setError(describeApiError(err, 'Não foi possível criar o servidor. Tente de novo.'));
    } finally {
      setBusy(false);
    }
  }

  async function submitJoin() {
    const code = parseInviteCode(link);
    if (!code) { setError('Esse link de convite não parece válido.'); return; }
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const joined = await acceptInviteLink(code);
      close();
      navigate(joined.channelId ? ROUTES.channel(joined.serverId, joined.channelId) : ROUTES.server(joined.serverId));
    } catch (err) {
      setError(describeApiError(err, 'Não foi possível entrar no servidor.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="max-w-[calc(100%-2rem)] text-text-primary sm:max-w-[440px]">
        {step === 'choose' && (
          <>
            <DialogHeader className="items-center text-center [&_[data-slot=dialog-description]]:text-body">
              <DialogTitle className="text-display font-bold">Criar seu servidor</DialogTitle>
              <DialogDescription>Seu servidor é onde você e seus amigos se reúnem. Crie o seu e comece a interagir.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => { setStep('create'); setName(`Servidor de ${state.me.displayName || state.me.name}`); }} className="flex h-14 items-center gap-3 rounded-lg border border-border-strong bg-surface-300 px-4 text-left transition-colors focus-ring hover:bg-bg-control-hover">
                <PlusCircleIcon size={32} weight="fill" className="flex-none text-green" />
                <span className="flex-1 text-body font-semibold text-text-primary">Criar o meu</span>
                <CaretRightIcon size={20} weight="fill" className="flex-none text-text-secondary" />
              </button>
              <p className="mt-4 text-center text-heading font-semibold text-text-strong">Já tem um convite?</p>
              <Button type="button" variant="secondary" size="lg" onClick={() => setStep('join')}>
                <LinkIcon size={18} /> Entrar em um servidor
              </Button>
            </div>
          </>
        )}
        {step === 'create' && (
          <form onSubmit={(e) => { e.preventDefault(); void submitCreate(); }} className="flex flex-col gap-4">
            <DialogHeader className="items-center text-center [&_[data-slot=dialog-description]]:text-body">
              <DialogTitle className="text-display font-bold">Personalize o seu servidor</DialogTitle>
              <DialogDescription>Dê uma personalidade ao seu novo servidor com um nome. Você pode mudar isso depois.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="server-name" className="text-body font-medium text-text-primary">Nome do servidor</Label>
              <Input id="server-name" value={name} maxLength={100} autoFocus onChange={(e) => setName(e.target.value)} />
              <p className="text-caption text-text-muted">Começa com #geral e um canal de voz Geral.</p>
            </div>
            {error && <p role="alert" className="text-label text-red-text">{error}</p>}
            <div className="flex items-center justify-between">
              <Button type="button" variant="ghost" onClick={() => { setStep('choose'); setError(null); }}><ArrowLeftIcon size={16} /> Voltar</Button>
              <Button type="submit" disabled={!name.trim() || busy}>{busy ? 'Criando…' : 'Criar'}</Button>
            </div>
          </form>
        )}
        {step === 'join' && (
          <form onSubmit={(e) => { e.preventDefault(); void submitJoin(); }} className="flex flex-col gap-4">
            <DialogHeader className="items-center text-center [&_[data-slot=dialog-description]]:text-body">
              <DialogTitle className="text-display font-bold">Entrar em um servidor</DialogTitle>
              <DialogDescription>Insira um convite abaixo para entrar em um servidor existente.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="server-invite" className="text-body font-medium text-text-primary">Link de convite</Label>
              <Input id="server-invite" value={link} autoFocus placeholder={`${window.location.origin}/invite/hTKzmak`} onChange={(e) => setLink(e.target.value)} />
            </div>
            {error && <p role="alert" className="text-label text-red-text">{error}</p>}
            <div className="flex items-center justify-between">
              <Button type="button" variant="ghost" onClick={() => { setStep('choose'); setError(null); }}><ArrowLeftIcon size={16} /> Voltar</Button>
              <Button type="submit" disabled={!link.trim() || busy}>{busy ? 'Entrando…' : 'Entrar no servidor'}</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
